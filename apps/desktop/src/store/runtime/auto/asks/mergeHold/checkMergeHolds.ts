import type { AutoTree } from '@goodboy/db';
import { knownLaunchStartMs } from '../../../../../shared/lib/knownLaunchStartMs';
import { publishQueue } from '../../publishQueue';
import type { AgentVerbContext } from '../../verbContext';
import { AUTO_MERGE_REFUSED } from '../runMergeOf';
import { askMergeAt } from './askMergeAt';
import { hostTargetOf } from './hostTargetOf';
import { isTurnedOnLater } from './isTurnedOnLater';
import { mergeChoiceNowOf } from './mergeChoiceNowOf';
import { isMergeUnanswered } from './isMergeUnanswered';
import { mergeHoldsOf, type MergeHold } from './mergeHoldsOf';
import { mergeQueueKeyOf } from './mergeQueueKeyOf';
import { takeMergeBack } from './takeMergeBack';
import { withMergeHeld } from './withMergeHeld';
import { writeMerge } from './writeMerge';

const HOST_ANSWER_MS = 120_000;

type HoldParams = {
  readonly ctx: AgentVerbContext;
  readonly hold: MergeHold;
};

const isAnswering = ({ ctx, hold }: HoldParams): boolean => {
  const { state, startedAt } = hold.merge;
  if (state !== 'turning_on' || startedAt === undefined) {
    return false;
  }
  const launchStartMs = knownLaunchStartMs();
  return (
    ctx.now() - startedAt < HOST_ANSWER_MS && (launchStartMs === null || startedAt > launchStartMs)
  );
};

const checkYes = async ({ ctx, hold }: HoldParams): Promise<void> => {
  const { merge, sessionId, mountId, isLive } = hold;
  const { method, sha } = merge;
  const now = await ctx.ports.readAutoMerge(hostTargetOf({ hold }));
  if (!now.isOpen) {
    await writeMerge({ ctx, hold, next: { state: 'ended', method, sha } });
    return;
  }
  if (now.headSha !== null && now.headSha !== sha) {
    const { branch } = hold.delegation.target;
    await withMergeHeld({
      ctx,
      place: {
        sessionId,
        mountId,
        worktreePath: null,
        branch: typeof branch === 'string' ? branch : null,
      },
      sha: now.headSha,
      push: async () => undefined,
      isOnline: () => true,
      refused: ({ reason }) => Promise.reject(new Error(reason)),
    });
    return;
  }
  if (merge.state === 'on') {
    if (!now.isOn || isTurnedOnLater({ merge, now })) {
      await writeMerge({ ctx, hold, next: { state: 'off', method, sha } });
    }
    return;
  }
  if (!now.isOn || !isLive) {
    await takeMergeBack({ ctx, hold });
    return;
  }
  const { enabledAt } = now;
  await writeMerge({
    ctx,
    hold,
    next: { state: 'on', method, sha, ...(enabledAt !== null && { enabledAt }) },
  });
};

const checkHold = async ({ ctx, hold }: HoldParams): Promise<void> => {
  const { merge, isLive, delegation } = hold;
  const { method, sha } = merge;
  if (isAnswering({ ctx, hold })) {
    return;
  }
  if (merge.state === 'turning_off') {
    await takeMergeBack({ ctx, hold });
    return;
  }
  const choice = await mergeChoiceNowOf({ ctx, delegation });
  if (choice === 'on' && isLive && merge.state !== 'on') {
    const isOn =
      merge.state === 'turning_on' && (await ctx.ports.readAutoMerge(hostTargetOf({ hold }))).isOn;
    await (isOn ? takeMergeBack({ ctx, hold }) : askMergeAt({ ctx, hold, sha, via: hold }));
    return;
  }
  if (merge.state === 'asked') {
    if (choice === 'off' && isLive) {
      await writeMerge({
        ctx,
        hold,
        next: { state: 'off', method, sha },
        message: AUTO_MERGE_REFUSED,
      });
    }
    return;
  }
  if (choice !== 'ask') {
    await takeMergeBack({ ctx, hold });
    return;
  }
  await checkYes({ ctx, hold });
};

type Params = {
  readonly ctx: AgentVerbContext;
  readonly trees: ReadonlyArray<AutoTree>;
};

export const checkMergeHolds = async ({ ctx, trees }: Params): Promise<ReadonlyArray<unknown>> => {
  const failures: unknown[] = [];
  for (const { delegation } of await mergeHoldsOf({ db: ctx.db, trees })) {
    await publishQueue
      .run({
        key: mergeQueueKeyOf({ delegation }),
        task: async () => {
          const holds = await mergeHoldsOf({ db: ctx.db, trees });
          const hold = holds.find((candidate) => candidate.delegation.id === delegation.id);
          const isOpen =
            hold?.merge.state === 'on' ||
            (hold !== undefined && isMergeUnanswered({ merge: hold.merge }));
          if (hold !== undefined && isOpen) {
            await checkHold({ ctx, hold });
          }
        },
      })
      .catch((error: unknown) => {
        failures.push(error);
      });
  }
  return failures;
};
