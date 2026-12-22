import { formatError } from '@goodboy/ui';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import type { LoopRuns } from './loopRuns';
import type { PlanPorts } from './planPorts';
import type { LoopParams, GetFn, SetFn } from './types';
import type { UtteranceRoute } from './utteranceRoute';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
  readonly planPorts: PlanPorts;
  readonly runs: LoopRuns;
};

type LoopModule = typeof import('./runVoiceLoop');

const loadLoop = (): Promise<LoopModule | null> =>
  import('./runVoiceLoop').catch((error: unknown) => {
    console.warn(`voice engine load failed: ${formatError(error)}`);
    return null;
  });

export const coordinateLoop =
  ({ set, get, latest, planPorts, runs }: Deps) =>
  async (params: LoopParams): Promise<UtteranceRoute> => {
    const loop = await loadLoop();
    return loop === null
      ? { kind: 'unloaded' }
      : loop.runVoiceLoop({ set, get, latest, planPorts, runs })(params);
  };
