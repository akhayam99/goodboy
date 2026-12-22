import { hasActionRunSurface } from '../../store/slices/action-runs/hasActionRunSurface';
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
    if (runKey === null || env.isRunClaimed === true || !bound.isMutating({ actionId })) {
      return bound.run(params);
    }
    const settled: Settled = { outcome: 'unchanged', hasFailed: false, error: null };
    const status = await env.getState().runAction({
      key: runKey,
      sessionId,
      actionId,
      choice,
      task: async () => {
        try {
          settled.outcome = await bound.run(params);
          return null;
        } catch (error) {
          settled.hasFailed = true;
          settled.error = error;
          throw error;
        }
      },
    });
    if (status === 'busy') {
      return 'unchanged';
    }
    if (settled.hasFailed && !hasActionRunSurface({ state: env.getState(), key: runKey })) {
      throw settled.error;
    }
    return settled.outcome;
  };
