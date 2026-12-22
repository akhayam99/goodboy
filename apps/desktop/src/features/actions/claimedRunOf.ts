import { ANOTHER_ACTION_RUNNING } from './anotherActionRunning';
import type { BoundObject } from './registry';
import type { ActionRunOutcome } from './types';

type Params = {
  readonly bound: BoundObject;
  readonly runKey: string | null;
  readonly sessionId: string | null;
};

type Settled = {
  outcome: ActionRunOutcome;
  hasFailed: boolean;
  error: unknown;
};

export const claimedRunOf =
  ({ bound, runKey, sessionId }: Params): BoundObject['run'] =>
  async (params) => {
    const { actionId, env, choice = null } = params;
    const word = bound.pendingWordOf({ actionId });
    if (runKey === null || env.isRunClaimed === true || word === null) {
      return bound.run(params);
    }
    const held = env.getState().actionRuns[runKey];
    const settled: Settled = { outcome: 'unchanged', hasFailed: false, error: null };
    const status = await env.getState().runAction({
      key: runKey,
      sessionId,
      actionId,
      choice,
      word,
      task: async () => {
        try {
          settled.outcome = await bound.run(params);
          return null;
        } catch (error) {
          settled.hasFailed = true;
          settled.error = error;
          return null;
        }
      },
    });
    if (status === 'busy') {
      if (held?.phase === 'pending' && held.actionId === actionId) {
        return 'unchanged';
      }
      throw new Error(ANOTHER_ACTION_RUNNING);
    }
    if (settled.hasFailed) {
      throw settled.error;
    }
    return settled.outcome;
  };
