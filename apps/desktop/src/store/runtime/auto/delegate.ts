import {
  AUTO_MAX_RUNNING_CHILDREN,
  floorRefusalsOf,
  parseDelegateSpec,
  parseProposeSpec,
  startWaitOf,
  type AutoDelegationRole,
  type RefusalChild,
} from '@goodboy/core/auto';
import { getAutoTree } from '@goodboy/db';
import {
  brandId,
  type AutoBatchId,
  type AutoDelegationId,
  type AutoRequestId,
} from '@goodboy/types';
import { textOf } from '@goodboy/types/helpers';
import { resolveRequestReplay, type AdmitChildInput, type AdmitOutcome } from './admit';
import { delegationReceipt } from './delegationReceipt';
import type { AgentCommand, BridgeOutcome } from './ports';
import { chainStepsOf } from './plan/chainStepsOf';
import { prepareReplace } from './returns/prepareReplace';
import type { RebriefLink } from './returns/rebriefCountOf';
import { isBatchWithWriterOf } from './isBatchWithWriterOf';
import { prepareRetry, type RecoveredRevise } from './prepareRetry';
import { readAdmissionPermissions } from './admission/readAdmissionPermissions';
import { refuseOutcome } from './refuseOutcome';
import { resolveDelegateChild } from './resolveDelegateChild';
import type { ChildRefusal } from './resolveChild/resolvedDelegateChild';
import { writeBatchNotes } from './refusals/writeBatchNotes';
import type { AgentVerbContext } from './verbContext';

export type DelegateParams = Readonly<{
  ctx: AgentVerbContext;
  command: AgentCommand;
  isProposal?: boolean;
}>;

type ReceiptOutcomeParams = {
  readonly ctx: AgentVerbContext;
  readonly command: AgentCommand;
  readonly requestId: AutoRequestId;
  readonly isReplay: boolean;
  readonly notes?: ReadonlyArray<string>;
  readonly refusals?: ReadonlyArray<RefusalChild>;
};

const receiptOutcome = async ({
  ctx,
  command,
  requestId,
  isReplay,
  notes = [],
  refusals = [],
}: ReceiptOutcomeParams): Promise<BridgeOutcome> => {
  await ctx.ports.refreshSessionArtifacts({ sessionId: command.grant.sessionId });
  const receipt = await delegationReceipt({
    db: ctx.db,
    treeId: command.grant.treeId,
    requestId,
  });
  return {
    isOk: true,
    data: {
      accepted: true,
      replayed: isReplay,
      ...receipt,
      ...(notes.length > 0 && { changedByTheApp: notes }),
      ...(refusals.length > 0 && {
        notStarted: refusals.map((entry) => ({
          slot: entry.slot,
          code: entry.code,
          message: entry.message,
        })),
      }),
      next: `End your turn now. Up to ${AUTO_MAX_RUNNING_CHILDREN} agents start when it is over and the rest start as those end; their results come back to you as a message.`,
    },
  };
};

type RefusedAdmitParams = {
  readonly outcome: Extract<AdmitOutcome, { kind: 'refused' }>;
};

const refusedAdmit = ({ outcome }: RefusedAdmitParams): BridgeOutcome =>
  refuseOutcome({
    code: outcome.code,
    perChild: outcome.perChild.map((entry) => ({
      slot: entry.slot,
      code: entry.code,
      latestRevision: entry.latestRevision,
      ...(entry.message === undefined ? {} : { message: entry.message }),
    })),
  });

type RecoveredOutcomeParams = {
  readonly recoveries: ReadonlyArray<RecoveredRevise>;
  readonly hasOthers: boolean;
};

const recoveredOutcome = ({ recoveries, hasOthers }: RecoveredOutcomeParams): BridgeOutcome => {
  const lines = recoveries.map(
    (recovery) =>
      `${recovery.delegationId} already landed version ${recovery.revision} of artifact ${recovery.artifactId}`,
  );
  if (hasOthers) {
    return refuseOutcome({
      code: 'retry_unavailable',
      message: `${lines.join('; ')}. Nothing was started: send the other children again without that retry.`,
    });
  }
  return {
    isOk: true,
    data: {
      accepted: false,
      recovered: recoveries,
      next: 'The earlier revise was not lost: its version is saved. Read it with agent status --artifact, and nothing was started again.',
    },
  };
};

type ProposalRoleParams = {
  readonly role: AutoDelegationRole | null;
};

export const delegate = async ({
  ctx,
  command,
  isProposal = false,
}: DelegateParams): Promise<BridgeOutcome> => {
  const { grant, args } = command;
  const requestIdText = textOf({ value: args['request-id'] });
  const specText = textOf({ value: args['spec'] });
  if (requestIdText === null || specText === null) {
    return refuseOutcome({
      code: 'spec_invalid',
      message: 'delegate needs --request-id and --spec',
    });
  }
  const isOwner = await ctx.scheduler.claim({ treeId: grant.treeId });
  if (!isOwner) {
    return refuseOutcome({ code: 'not_owner' });
  }
  const parsed = isProposal
    ? parseProposeSpec({ text: specText })
    : parseDelegateSpec({ text: specText });
  if (parsed.kind === 'refused') {
    return refuseOutcome({
      code: parsed.code,
      message: parsed.message,
      perChild: parsed.perChild,
    });
  }
  const { requestId, replay } = await resolveRequestReplay({
    db: ctx.db,
    treeId: grant.treeId,
    requestIdText,
    requestHash: parsed.hash,
    canDerive: !isProposal,
  });
  if (replay !== null && replay.kind === 'replayed') {
    return receiptOutcome({ ctx, command, requestId, isReplay: true });
  }
  if (replay !== null && replay.kind === 'refused') {
    return refuseOutcome({ code: replay.code });
  }
  const floor = isProposal
    ? []
    : floorRefusalsOf({
        children: parsed.children.map((child) => ({
          role: child.role,
          difficulty: child.difficulty,
          isPublishing: child.publish !== null,
          isRetry: child.retryOf !== null || child.revises !== null,
        })),
      });
  const notes: string[] = [
    ...parsed.children.flatMap((child) => child.notes ?? []),
    ...floor.map((entry) => `child ${entry.slot + 1}: ${entry.message}`),
  ];
  const tree = await getAutoTree({ db: ctx.db, treeId: grant.treeId });
  if (tree === null) {
    return refuseOutcome({ code: 'not_owner' });
  }
  const { level } = await readAdmissionPermissions({ db: ctx.db, treeId: tree.id });
  const isConfirmAsked = 'isConfirmAsked' in parsed && parsed.isConfirmAsked === true;
  const isProposalAsked = ({ role }: ProposalRoleParams): boolean =>
    isProposal &&
    startWaitOf({
      level,
      role: role ?? 'implementer',
      isProposal,
      isQuestion: isConfirmAsked,
    }) === 'ask';
  const mounts = await ctx.ports.loadMounts({ sessionId: grant.sessionId });
  const inputs: AdmitChildInput[] = [];
  const refusals: ChildRefusal[] = [...parsed.refused];
  const chainSteps = await chainStepsOf({ ctx, tree, children: parsed.children });
  const recoveries: RecoveredRevise[] = [];
  const batchRebriefs: RebriefLink[] = [];
  const batchRetries = new Set<string>();
  const isBatchWithWriter = await isBatchWithWriterOf({ ctx, children: parsed.children });
  for (const [index, child] of parsed.children.entries()) {
    const slot = parsed.slots[index] ?? index;
    const replaceRefusal = await prepareReplace({
      ctx,
      tree,
      child,
      slot,
      batchRebriefs,
      isConfirmGated: isProposalAsked({ role: child.role }),
    });
    if (replaceRefusal !== null) {
      refusals.push(replaceRefusal);
      continue;
    }
    if (child.replaces !== null) {
      batchRebriefs.push({
        id: brandId<AutoDelegationId>({ value: `batch-replace-${String(slot)}` }),
        retryOf: null,
        request: { replaces: child.replaces },
      });
    }
    const prepared =
      child.retryOf === null
        ? null
        : await prepareRetry({
            ctx,
            tree,
            child,
            slot,
            batchRetries,
            batchRebriefs,
            isConfirmGated: isProposalAsked({ role: child.role }),
          });
    if (prepared !== null && prepared.kind === 'refused') {
      refusals.push(prepared.refusal);
      continue;
    }
    if (child.retryOf !== null) {
      batchRetries.add(prepared?.kind === 'resolve' ? prepared.original.id : child.retryOf);
    }
    if (prepared?.kind === 'resolve' && prepared.note !== null) {
      notes.push(prepared.note);
    }
    if (prepared?.kind === 'resolve' && prepared.continueWith !== null) {
      batchRebriefs.push({
        id: brandId<AutoDelegationId>({ value: `batch-retry-${String(slot)}` }),
        retryOf: prepared.original.id,
        request: { continueWith: prepared.continueWith },
      });
    }
    if (prepared !== null && prepared.kind === 'recovered') {
      recoveries.push(prepared.recovery);
      continue;
    }
    const resolved = await resolveDelegateChild({
      ctx,
      grant,
      tree,
      child: prepared === null ? child : prepared.child,
      slot,
      mounts,
      retry: prepared === null ? null : prepared.original,
      continueWith: prepared === null ? null : prepared.continueWith,
      chainStep: chainSteps[index] ?? null,
      isBatchWithWriter,
      isProposal,
      isConfirmAsked,
    });
    if (resolved.kind === 'ok') {
      notes.push(...resolved.notes);
      inputs.push({
        ...resolved.input,
        isProposal,
        request: {
          ...resolved.input.request,
          ...('alternatives' in parsed && { alternatives: parsed.alternatives }),
          ...(child.replaces !== null && { replaces: child.replaces }),
        },
      });
      continue;
    }
    refusals.push(resolved.refusal);
  }
  const firstRefusal = refusals[0];
  const isPartial = firstRefusal !== undefined && inputs.length > 0 && recoveries.length === 0;
  if (firstRefusal !== undefined && !isPartial) {
    const mount = refusals.find((refusal) => refusal.mount !== undefined)?.mount;
    return refuseOutcome({
      code: firstRefusal.code,
      message: firstRefusal.message,
      perChild: refusals,
      ...(mount === undefined ? {} : { mount }),
    });
  }
  if (recoveries.length > 0) {
    return recoveredOutcome({ recoveries, hasOthers: inputs.length > 0 });
  }
  const outcome = await ctx.scheduler.admit({
    treeId: grant.treeId,
    callerAgentId: grant.agentId,
    generation: grant.generation,
    runId: grant.runId,
    requestId,
    requestHash: parsed.hash,
    batchId: brandId<AutoBatchId>({ value: ctx.ports.newId() }),
    children: inputs,
    isPlanApprovalRequired: ctx.ports.isPlanApprovalRequired(),
  });
  if (outcome.kind === 'refused') {
    return refusedAdmit({ outcome });
  }
  if (outcome.kind !== 'replayed') {
    await writeBatchNotes({
      ctx,
      tree,
      runId: grant.runId,
      action: isProposal ? 'propose' : 'delegate',
      notes,
      refusals,
    });
  }
  return receiptOutcome({
    ctx,
    command,
    requestId,
    isReplay: outcome.kind === 'replayed',
    notes,
    refusals,
  });
};
