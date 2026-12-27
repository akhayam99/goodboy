import { classifyAgent } from '../../../features/session/agent-kind';
import { LATE_START_MAX_MS } from './constants';
import { isContinueOnResetOn } from './isContinueOnResetOn';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = {
  readonly get: LimitStopsDeps['get'];
  readonly stop: LimitStop;
};

const isAutoWork = ({ get, stop }: Params): boolean => {
  if (stop.autoChild !== undefined || stop.input.origin === 'delegation') {
    return true;
  }
  const agent = (get().sessionPhaseRuns[stop.sessionId] ?? []).find(
    (run) => run.id === stop.agentId,
  );
  if (agent === undefined) {
    return true;
  }
  return classifyAgent({ agent, override: get().agentKindOverride[agent.id] ?? null }) === 'auto';
};

export const isStartedOnItsOwn = async ({ get, stop }: Params): Promise<boolean> => {
  if (isAutoWork({ get, stop }) || stop.resetAtMs - Date.now() > LATE_START_MAX_MS) {
    return false;
  }
  return isContinueOnResetOn().catch((error: unknown) => {
    console.warn('reading the usage limit setting failed, the continue waits for a click', error);
    return false;
  });
};
