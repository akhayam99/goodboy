import {
  AUTO_CLOSE_SHAPE,
  describeAutoRefusal,
  parseAutoBlock,
  parseAutoCloseBlocks,
  parseAutoMountBlocks,
  parseAutoNoteBlocks,
  parseAutoPlanBlocks,
  parseDelegateSpec,
  parseProposeSpec,
  type AutoBlock,
  type AutoRefusalCode,
} from '@goodboy/core/auto';
import { getAutoTree, type AutoTree } from '@goodboy/db';
import { resolveRequestReplay } from './admit';
import { applyApproveBlock } from './approve/applyApproveBlock';
import { applyLeadEdit } from './edit/applyLeadEdit';
import { applyGuideBlock } from './guide/applyGuideBlock';
import { applyMountBlock } from './mount/applyMountBlock';
import { applyPlanBlock } from './plan/applyPlanBlock';
import type { AgentCommand, AutoTurnEnded } from './ports';
import { runAutoCommand } from './runAutoCommand';
import type { AgentVerbContext } from './verbContext';
import { writeRefusal } from './mount/writeRefusal';

export type ApplyAutoBlockParams = Readonly<{
  ctx: AgentVerbContext;
  ended: AutoTurnEnded;
}>;

export type ApplyAutoBlockOutcome =
  | Readonly<{ kind: 'skipped'; reason: 'not_ok' | 'not_current' | 'no_block' | 'stale' }>
  | Readonly<{ kind: 'applied'; action: AutoBlock['action'] }>
  | Readonly<{ kind: 'refused'; action: string; code: string }>;

const SILENT_CODES: ReadonlyArray<string> = ['tree_stopped', 'generation_changed', 'not_owner'];
const INVALID_BLOCK_CODE: AutoRefusalCode = 'spec_invalid';

type GrantParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly ended: AutoTurnEnded;
};

const workspaceOf = async ({ ctx, tree }: Pick<GrantParams, 'ctx' | 'tree'>): Promise<string> => {
  const rows = await ctx.db.select<{ readonly workspace_id: string }>(
    'SELECT workspace_id FROM sessions WHERE id = ?',
    [tree.sessionId],
  );
  return rows[0]?.workspace_id ?? '';
};

type CommandParams = {
  readonly block: Exclude<
    AutoBlock,
    { action: 'mount' | 'follow' | 'hold' | 'deviate' | 'approve' | 'plan' | 'edit' }
  >;
  readonly grant: AgentCommand['grant'];
};

const commandOf = ({ block, grant }: CommandParams): AgentCommand => {
  switch (block.action) {
    case 'delegate':
    case 'propose':
      return {
        verb: block.action,
        args: { 'request-id': block.requestId ?? `auto-${grant.runId}`, spec: block.spec },
        grant,
      };
    case 'answer':
      return {
        verb: 'answer',
        args: {
          delegation: block.delegation,
          question: block.question,
          text: block.text,
          ...(block.artifact === null ? {} : { artifact: block.artifact }),
        },
        grant,
      };
    case 'release':
      return {
        verb: 'release',
        args: { delegation: block.delegation, reason: block.reason },
        grant,
      };
    case 'message':
      return {
        verb: 'message',
        args: { delegation: block.delegation, text: block.text },
        grant,
      };
    case 'stop':
      return {
        verb: 'stop',
        args: { delegation: block.delegation, reason: block.reason },
        grant,
      };
    case 'close':
      return {
        verb: 'close',
        args: { target: block.target, as: block.as, reason: block.reason },
        grant,
      };
    case 'finish':
      return { verb: 'finish', args: { summary: block.summary }, grant };
    default: {
      const unreachable: never = block;
      return unreachable;
    }
  }
};

type RolesParams = {
  readonly block: AutoBlock;
};

const rolesOf = ({ block }: RolesParams): ReadonlyArray<string> => {
  if (block.action !== 'delegate' && block.action !== 'propose') {
    return [];
  }
  const spec =
    block.action === 'propose'
      ? parseProposeSpec({ text: block.spec })
      : parseDelegateSpec({ text: block.spec });
  if (spec.kind !== 'ok') {
    return [];
  }
  return spec.children.flatMap((child) => (child.role === null ? [] : [child.role]));
};

const grantOf = async ({ ctx, tree, ended }: GrantParams): Promise<AgentCommand['grant']> => ({
  agentId: ended.agentId,
  treeId: tree.id,
  generation: ended.generation,
  workspaceId: await workspaceOf({ ctx, tree }),
  sessionId: tree.sessionId,
  runId: ended.runId,
});

const runEarlierCloses = async ({ ctx, tree, ended }: GrantParams): Promise<void> => {
  const lines: string[] = [];
  let code: string = INVALID_BLOCK_CODE;
  for (const parsed of parseAutoCloseBlocks({ text: ended.assistantText })) {
    if (parsed.kind !== 'block' || parsed.block.action !== 'close') {
      lines.push(parsed.kind === 'invalid' ? parsed.reason : AUTO_CLOSE_SHAPE);
      continue;
    }
    const grant = await grantOf({ ctx, tree, ended });
    const outcome = await runAutoCommand({
      ctx,
      command: commandOf({ block: parsed.block, grant }),
    });
    if (!outcome.isOk) {
      code = outcome.code ?? INVALID_BLOCK_CODE;
      lines.push(
        `${parsed.block.target}: ${outcome.error ?? describeAutoRefusal({ code: INVALID_BLOCK_CODE })}`,
      );
    }
  }
  if (lines.length === 0) {
    return;
  }
  await writeRefusal({
    ctx,
    tree,
    runId: ended.runId,
    action: 'close',
    code,
    text: lines.join('\n'),
    roles: [],
    joinKey: `refusal:${ended.runId}:close`,
  });
};

const runEarlierNotes = async ({ ctx, tree, ended }: GrantParams): Promise<void> => {
  const outcomes = parseAutoNoteBlocks({ text: ended.assistantText });
  for (const [index, parsed] of outcomes.entries()) {
    const joinSuffix = `note-${index}`;
    if (
      parsed.kind === 'block' &&
      (parsed.block.action === 'follow' || parsed.block.action === 'deviate')
    ) {
      await applyGuideBlock({ ctx, tree, ended, block: parsed.block, joinSuffix });
      continue;
    }
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: 'block',
      code: INVALID_BLOCK_CODE,
      text: describeAutoRefusal({
        code: INVALID_BLOCK_CODE,
        ...(parsed.kind === 'invalid' && { message: parsed.reason }),
      }),
      roles: [],
      joinKey: `refusal:${ended.runId}:${joinSuffix}`,
    });
  }
};

const runEarlierPlans = async ({ ctx, tree, ended }: GrantParams): Promise<void> => {
  const outcomes = parseAutoPlanBlocks({ text: ended.assistantText });
  for (const [index, parsed] of outcomes.entries()) {
    const joinSuffix = `plan-${index}`;
    if (parsed.kind === 'block' && parsed.block.action === 'plan') {
      await applyPlanBlock({ ctx, tree, ended, block: parsed.block, joinSuffix });
      continue;
    }
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: 'plan',
      code: INVALID_BLOCK_CODE,
      text: describeAutoRefusal({
        code: INVALID_BLOCK_CODE,
        ...(parsed.kind === 'invalid' && { message: parsed.reason }),
      }),
      roles: [],
      joinKey: `refusal:${ended.runId}:${joinSuffix}`,
    });
  }
};

const runEarlierMounts = async ({ ctx, tree, ended }: GrantParams): Promise<void> => {
  const outcomes = parseAutoMountBlocks({ text: ended.assistantText });
  for (const [index, parsed] of outcomes.entries()) {
    const joinKey = `refusal:${ended.runId}:mount-${index}`;
    if (parsed.kind === 'block' && parsed.block.action === 'mount') {
      await applyMountBlock({ ctx, tree, ended, block: parsed.block, joinKey });
      continue;
    }
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: 'mount',
      code: INVALID_BLOCK_CODE,
      text: describeAutoRefusal({
        code: INVALID_BLOCK_CODE,
        ...(parsed.kind === 'invalid' && { message: parsed.reason }),
      }),
      roles: [],
      joinKey,
    });
  }
};

type RunBlockParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly ended: AutoTurnEnded;
  readonly block: AutoBlock;
};

const runBlock = async ({
  ctx,
  tree,
  ended,
  block,
}: RunBlockParams): Promise<ApplyAutoBlockOutcome> => {
  if (block.action === 'mount') {
    const isDone = await applyMountBlock({ ctx, tree, ended, block });
    if (isDone) {
      return { kind: 'applied', action: 'mount' };
    }
    return { kind: 'refused', action: 'mount', code: 'mount_missing' };
  }
  if (block.action === 'plan') {
    const planned = await applyPlanBlock({ ctx, tree, ended, block });
    return planned.kind === 'applied'
      ? { kind: 'applied', action: 'plan' }
      : { kind: 'refused', action: 'plan', code: planned.code };
  }
  if (block.action === 'approve') {
    const approved = await applyApproveBlock({ ctx, tree, ended, block });
    return approved.kind === 'applied'
      ? { kind: 'applied', action: 'approve' }
      : { kind: 'refused', action: 'approve', code: approved.code };
  }
  if (block.action === 'edit') {
    const edited = await applyLeadEdit({ ctx, tree, ended, block });
    return edited.kind === 'applied'
      ? { kind: 'applied', action: 'edit' }
      : { kind: 'refused', action: 'edit', code: edited.code };
  }
  if (block.action === 'follow' || block.action === 'hold' || block.action === 'deviate') {
    const outcome = await applyGuideBlock({ ctx, tree, ended, block });
    if (outcome.kind === 'stale') {
      return { kind: 'skipped', reason: 'stale' };
    }
    return outcome.kind === 'applied'
      ? { kind: 'applied', action: block.action }
      : { kind: 'refused', action: block.action, code: outcome.code };
  }
  const command = commandOf({ block, grant: await grantOf({ ctx, tree, ended }) });
  const outcome = await runAutoCommand({ ctx, command });
  if (outcome.isOk) {
    return { kind: 'applied', action: block.action };
  }
  const code = outcome.code ?? INVALID_BLOCK_CODE;
  if (SILENT_CODES.includes(code)) {
    return { kind: 'skipped', reason: 'stale' };
  }
  await writeRefusal({
    ctx,
    tree,
    runId: ended.runId,
    action: block.action,
    code,
    text: outcome.error ?? describeAutoRefusal({ code: INVALID_BLOCK_CODE }),
    roles: rolesOf({ block }),
    ...(outcome.mount === undefined ? {} : { mount: outcome.mount }),
  });
  return { kind: 'refused', action: block.action, code };
};

type PastTurnParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree | null;
  readonly ended: AutoTurnEnded;
};

const NOT_CURRENT: ApplyAutoBlockOutcome = { kind: 'skipped', reason: 'not_current' };

const answerPastTurn = async ({
  ctx,
  tree,
  ended,
}: PastTurnParams): Promise<ApplyAutoBlockOutcome> => {
  if (tree === null || tree.generation !== ended.generation || tree.stopState !== 'none') {
    return NOT_CURRENT;
  }
  const parsed = parseAutoBlock({ text: ended.assistantText });
  if (
    parsed.kind !== 'block' ||
    (parsed.block.action !== 'delegate' && parsed.block.action !== 'propose')
  ) {
    return NOT_CURRENT;
  }
  const spec =
    parsed.block.action === 'propose'
      ? parseProposeSpec({ text: parsed.block.spec })
      : parseDelegateSpec({ text: parsed.block.spec });
  const resolved =
    spec.kind === 'ok'
      ? await resolveRequestReplay({
          db: ctx.db,
          treeId: tree.id,
          requestIdText: parsed.block.requestId ?? `auto-${ended.runId}`,
          requestHash: spec.hash,
          canDerive: parsed.block.action === 'delegate',
        })
      : null;
  const replay = resolved?.replay ?? null;
  if (replay !== null && replay.kind === 'replayed') {
    return { kind: 'applied', action: parsed.block.action };
  }
  const code: AutoRefusalCode = 'not_deciding';
  await writeRefusal({
    ctx,
    tree,
    runId: ended.runId,
    action: parsed.block.action,
    code,
    text: describeAutoRefusal({ code }),
    roles: rolesOf({ block: parsed.block }),
  });
  return { kind: 'refused', action: parsed.block.action, code };
};

export const applyAutoBlock = async ({
  ctx,
  ended,
}: ApplyAutoBlockParams): Promise<ApplyAutoBlockOutcome> => {
  if (ended.exit !== 'ok') {
    return { kind: 'skipped', reason: 'not_ok' };
  }
  const tree = await getAutoTree({ db: ctx.db, treeId: ended.treeId });
  const isCurrent =
    tree !== null &&
    tree.generation === ended.generation &&
    tree.activeRunId === ended.runId &&
    tree.phase === 'deciding' &&
    tree.stopState === 'none';
  if (!isCurrent) {
    return answerPastTurn({ ctx, tree, ended });
  }
  await runEarlierCloses({ ctx, tree, ended });
  await runEarlierNotes({ ctx, tree, ended });
  await runEarlierPlans({ ctx, tree, ended });
  await runEarlierMounts({ ctx, tree, ended });
  const parsed = parseAutoBlock({ text: ended.assistantText });
  if (parsed.kind === 'none') {
    return { kind: 'skipped', reason: 'no_block' };
  }
  if (parsed.kind === 'invalid') {
    const text = describeAutoRefusal({ code: INVALID_BLOCK_CODE, message: parsed.reason });
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: 'block',
      code: INVALID_BLOCK_CODE,
      text,
      roles: [],
    });
    return { kind: 'refused', action: 'block', code: INVALID_BLOCK_CODE };
  }
  return runBlock({ ctx, tree, ended, block: parsed.block });
};
