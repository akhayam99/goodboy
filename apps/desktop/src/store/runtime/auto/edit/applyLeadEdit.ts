import {
  describeAutoRefusal,
  guideGateOf,
  leadEditBoundsOf,
  pickAutoMount,
  type AutoBlock,
  type AutoRefusalCode,
} from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import { readSessionReach } from '../level/readSessionReach';
import { ensureRunGuide } from '../../runGuide/ensureRunGuide';
import { isPlaceMount } from '../mount/isPlaceMount';
import { writeRefusal } from '../mount/writeRefusal';
import type { AutoTurnEnded } from '../ports';
import type { AgentVerbContext } from '../verbContext';

export type EditBlock = Extract<AutoBlock, { action: 'edit' }>;

export type ApplyLeadEditOutcome =
  Readonly<{ kind: 'applied' }> | Readonly<{ kind: 'refused'; code: AutoRefusalCode }>;

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly ended: AutoTurnEnded;
  readonly block: EditBlock;
};

type RefuseParams = {
  readonly code: AutoRefusalCode;
  readonly text: string;
};

const BUSY_TEXT =
  'An agent is changing files in that folder right now. Nothing was written. Hand the change to that agent, or wait for it to finish.';

const READ_ONLY_TEXT =
  'The user keeps this session on Read only. Nothing was written. Tell the user what you would change.';

const IN_FOLDER_TEXT =
  'That project works in its folder, and an edit block needs a branch. Nothing was changed. Hand the change to one light implementer, or ask the user.';

type HolderParams = Readonly<{ runId: string }>;

export const leadEditHolderOf = ({ runId }: HolderParams): string => `lead-edit:${runId}`;

export const applyLeadEdit = async ({
  ctx,
  tree,
  ended,
  block,
}: Params): Promise<ApplyLeadEditOutcome> => {
  const refuse = async ({ code, text }: RefuseParams): Promise<ApplyLeadEditOutcome> => {
    await writeRefusal({
      ctx,
      tree,
      runId: ended.runId,
      action: block.action,
      code,
      text,
      roles: [],
      joinKey: `refusal:${ended.runId}:edit`,
    });
    return { kind: 'refused', code };
  };
  const bounds = leadEditBoundsOf({ edits: block.edits });
  if (bounds.kind === 'refused') {
    return refuse({ code: bounds.code, text: bounds.text });
  }
  const { mode } = await readSessionReach({ db: ctx.db, sessionId: tree.sessionId });
  if (mode === 'plan') {
    return refuse({ code: 'edit_refused', text: READ_ONLY_TEXT });
  }
  const guide = await ensureRunGuide({ db: ctx.db, treeId: tree.id });
  const gate = guideGateOf({ guide, roles: ['implementer'] });
  if (gate !== null) {
    return refuse({ code: gate.code, text: describeAutoRefusal({ code: gate.code }) });
  }
  const mounts = await ctx.ports.loadMounts({ sessionId: tree.sessionId });
  const onBranches = mounts.filter((mount) => !isPlaceMount({ mount }));
  const picked = pickAutoMount({
    role: 'implementer',
    requested: block.mount,
    mounts: onBranches,
    primaryMountId: null,
  });
  const isForFolder =
    block.mount === null
      ? onBranches.length === 0 && mounts.length > 0
      : mounts.some(
          (mount) =>
            isPlaceMount({ mount }) &&
            (mount.id === block.mount ||
              mount.mountName?.toLowerCase() === block.mount?.toLowerCase()),
        );
  if (picked.kind === 'refused' && isForFolder) {
    return refuse({ code: 'edit_refused', text: IN_FOLDER_TEXT });
  }
  if (picked.kind === 'refused') {
    return refuse({ code: picked.code, text: picked.message });
  }
  const { mount } = picked;
  if (mount.worktreePath === null) {
    return refuse({ code: 'mount_missing', text: 'That mount has no folder on disk right now.' });
  }
  const outcome = await ctx.ports.applyLeadEdit({
    sessionId: tree.sessionId,
    mountId: mount.id,
    mountRevision: mount.revision,
    worktreePath: mount.worktreePath,
    branch: mount.branch,
    message: block.message,
    edits: block.edits,
    holder: leadEditHolderOf({ runId: ended.runId }),
  });
  if (outcome.kind === 'locked') {
    return refuse({ code: 'edit_refused', text: BUSY_TEXT });
  }
  if (outcome.kind === 'refused') {
    return refuse({
      code: 'edit_refused',
      text: `${outcome.message}. Nothing was changed. Hand the change to one light implementer, or ask the user.`,
    });
  }
  if (outcome.kind === 'failed') {
    return refuse({
      code: 'edit_refused',
      text: `${outcome.message}. Check that folder before going on, then hand the change to one light implementer, or ask the user.`,
    });
  }
  ctx.ports.noteLeadEdit({
    sessionId: tree.sessionId,
    agentId: ended.agentId,
    runId: ended.runId,
    mountId: mount.id,
    worktreePath: mount.worktreePath,
    summary: block.message,
    applied: outcome,
  });
  return { kind: 'applied' };
};
