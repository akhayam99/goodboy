import {
  AUTO_OWNER_GUARD_SQL,
  autoOwnerGuardParams,
  getAutoDelegation,
  getAutoTree,
  type AutoDelegation,
  type GuardedStatement,
} from '@goodboy/db';
import type { AutoDelegationId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import { publishQueue } from '../publishQueue';
import type { AgentVerbContext } from '../verbContext';
import { hostTargetOf } from './mergeHold/hostTargetOf';
import { isMergeUnanswered } from './mergeHold/isMergeUnanswered';
import { mergeChoiceNowOf } from './mergeHold/mergeChoiceNowOf';
import { mergeHoldsOf, type MergeHold } from './mergeHold/mergeHoldsOf';
import { mergeQueueKeyOf } from './mergeHold/mergeQueueKeyOf';
import { turnOffOnHost } from './mergeHold/turnOffOnHost';
import { writeMerge } from './mergeHold/writeMerge';
import { AUTO_MERGE_REFUSED } from './runMergeOf';

const ABORT_TREE = 'merge_tree';
const NEWER_COMMIT = 'A newer commit is online, so nothing merges. Read it and answer again.';
const NEVER_NOW = 'This workspace never merges now, so nothing merges. You can change it in Rules.';

type HoldParams = {
  readonly ctx: AgentVerbContext;
  readonly hold: MergeHold;
};

type LiveParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
};

const liveTreeGuard = ({ ctx, delegation }: LiveParams): GuardedStatement => ({
  sql: `SELECT 1 FROM auto_trees
    WHERE id = ? AND generation = ? AND stop_state = 'none'
      AND phase NOT IN ('stopping', 'stopped', 'finished') AND ${AUTO_OWNER_GUARD_SQL}`,
  params: [
    delegation.treeId,
    delegation.generation,
    ...autoOwnerGuardParams({ ownerId: ctx.scheduler.ownerId, nowMs: ctx.now() }),
  ],
  abortWhen: 'noRows',
  abortCode: ABORT_TREE,
});

const sayNo = async ({ ctx, hold }: HoldParams): Promise<AskAnswerResult> => {
  const { method, sha } = hold.merge;
  const leaving: MergeHold = { ...hold, merge: { state: 'turning_off', method, sha } };
  const guards = [liveTreeGuard({ ctx, delegation: hold.delegation })];
  if (!(await writeMerge({ ctx, hold, next: leaving.merge, guards }))) {
    return 'settled';
  }
  const turned = await turnOffOnHost({ ctx, hold: leaving, isAnyones: true }).catch(
    (error: unknown) => {
      throw new Error(
        `Your no is saved, but Goodboy could not check #${hold.number} on GitHub. It keeps trying. ${formatError(error)}`,
      );
    },
  );
  const state = turned === 'ended' ? 'ended' : 'declined';
  await writeMerge({ ctx, hold: leaving, next: { state, method, sha } });
  return 'declined';
};

type RuleParams = Pick<MergeHold, 'merge'>;

const ruleKeptOf = ({ merge }: RuleParams) =>
  merge.rule === undefined ? {} : { rule: merge.rule };

type FailedParams = HoldParams & {
  readonly reason: string;
};

const settleFailedYes = async ({ ctx, hold, reason }: FailedParams): Promise<string | null> => {
  const { number, merge } = hold;
  const { method, sha } = merge;
  const now = await ctx.ports.readAutoMerge(hostTargetOf({ hold })).catch((): null => null);
  if (now === null) {
    throw new Error(
      `${reason} Goodboy can't tell yet whether #${number} merges by itself. It keeps checking.`,
    );
  }
  if (!now.isOpen) {
    await writeMerge({ ctx, hold, next: { state: 'ended', method, sha } });
    throw new Error(`#${number} is merged or closed already.`);
  }
  const online = now.headSha ?? sha;
  if (now.isOn && online === sha) {
    return now.enabledAt;
  }
  if (now.isOn) {
    await turnOffOnHost({ ctx, hold });
  }
  await writeMerge({
    ctx,
    hold,
    next: { state: 'asked', method, sha: online, ...ruleKeptOf({ merge }) },
  });
  throw new Error(online === sha ? reason : NEWER_COMMIT);
};

const turnOnFor = async ({ ctx, hold }: HoldParams): Promise<string | null> => {
  const { sessionId, mountId, number, merge } = hold;
  const failure = await ctx.ports
    .turnOnAutoMerge({ sessionId, mountId, number, method: merge.method, sha: merge.sha })
    .then((outcome) => (outcome.kind === 'off' ? outcome.message : null))
    .catch((error: unknown) => formatError(error));
  if (failure !== null) {
    return settleFailedYes({ ctx, hold, reason: failure });
  }
  const now = await ctx.ports.readAutoMerge(hostTargetOf({ hold })).catch((): null => null);
  const isMoved = now !== null && now.isOn && now.headSha !== null && now.headSha !== merge.sha;
  if (isMoved) {
    return settleFailedYes({ ctx, hold, reason: NEWER_COMMIT });
  }
  return now?.enabledAt ?? null;
};

const sayYes = async ({ ctx, hold }: HoldParams): Promise<AskAnswerResult> => {
  const { delegation, merge, number } = hold;
  const { method, sha } = merge;
  if ((await mergeChoiceNowOf({ ctx, delegation })) === 'off') {
    await turnOffOnHost({ ctx, hold });
    await writeMerge({
      ctx,
      hold,
      next: { state: 'off', method, sha },
      message: AUTO_MERGE_REFUSED,
    });
    throw new Error(NEVER_NOW);
  }
  const leaving: MergeHold = {
    ...hold,
    merge: {
      state: 'turning_on',
      method,
      sha,
      startedAt: ctx.now(),
      ...ruleKeptOf({ merge }),
    },
  };
  const isStarted = await writeMerge({
    ctx,
    hold,
    next: leaving.merge,
    guards: [liveTreeGuard({ ctx, delegation })],
  });
  if (!isStarted) {
    return 'settled';
  }
  const enabledAt = await turnOnFor({ ctx, hold: leaving });
  const isSaved = await writeMerge({
    ctx,
    hold: leaving,
    next: {
      state: 'on',
      method,
      sha,
      ...(enabledAt !== null && { enabledAt }),
      ...ruleKeptOf({ merge }),
    },
    guards: [liveTreeGuard({ ctx, delegation })],
  }).catch((error: unknown) => {
    throw new Error(
      `Auto-merge is on for #${number}, but that could not be saved. Goodboy checks it again. ${formatError(error)}`,
    );
  });
  if (isSaved) {
    return 'allowed';
  }
  await turnOffOnHost({ ctx, hold: leaving }).catch(async (error: unknown) => {
    await writeMerge({
      ctx,
      hold: leaving,
      next: { state: 'turning_off', method, sha },
      isForced: true,
    });
    throw error;
  });
  return 'settled';
};

type FindParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly sha: string;
};

const waitingHoldOf = async ({ ctx, delegation, sha }: FindParams): Promise<MergeHold | null> => {
  const tree = await getAutoTree({ db: ctx.db, treeId: delegation.treeId });
  if (tree === null) {
    return null;
  }
  const holds = await mergeHoldsOf({ db: ctx.db, trees: [tree] });
  const hold = holds.find((candidate) => candidate.delegation.id === delegation.id);
  const isWaiting =
    hold !== undefined &&
    hold.isLive &&
    hold.merge.sha === sha &&
    isMergeUnanswered({ merge: hold.merge });
  return isWaiting ? hold : null;
};

type Params = {
  readonly ctx: AgentVerbContext;
  readonly delegationId: AutoDelegationId;
  readonly sha: string;
  readonly answer: AskAnswer;
};

export const answerMerge = async ({
  ctx,
  delegationId,
  sha,
  answer,
}: Params): Promise<AskAnswerResult> => {
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId });
  if (delegation === null) {
    return 'settled';
  }
  return publishQueue.run({
    key: mergeQueueKeyOf({ delegation }),
    task: async () => {
      const hold = await waitingHoldOf({ ctx, delegation, sha });
      if (hold === null) {
        return 'settled';
      }
      return answer === 'allow' ? sayYes({ ctx, hold }) : sayNo({ ctx, hold });
    },
  });
};
