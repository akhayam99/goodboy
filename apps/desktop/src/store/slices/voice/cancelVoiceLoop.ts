import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { closeLoopTurn } from './closeLoopTurn';
import { LOOP_KEY } from './loopKey';
import type { LoopRuns } from './loopRuns';
import { stopLoop } from './stopLoop';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
  readonly runs: LoopRuns;
};

const CANCELLED = 'Cancelled.';

export const cancelVoiceLoop =
  ({ set, get, latest, runs }: Deps) =>
  async (): Promise<void> => {
    const loop = get().voiceLoop;
    if (loop === null || (loop.status !== 'working' && loop.status !== 'acting')) {
      return;
    }
    latest.cancel({ key: LOOP_KEY });
    runs.abort();
    if (loop.planId !== null) {
      await get().cancelPlan({ planId: loop.planId, reason: CANCELLED });
    }
    stopLoop({ set, get, text: CANCELLED });
    await closeLoopTurn({ set, get, text: CANCELLED });
  };
