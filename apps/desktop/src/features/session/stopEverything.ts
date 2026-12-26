import type { SessionId } from '@goodboy/types';
import type { ShowToast } from '../../shared/components/Toast';
import { NAMES } from '../../shared/utils/names';
import type { AppStore } from '../../store/store';
import type { StopWorkState } from '../../store/runtime/live-work/stopWork';
import { offerResume, type ResumeState, type StoppedAgent } from './offerResume';
import { stopAllRunningAgents } from './stopAllRunningAgents';
import { stopEverythingMessageOf } from './stopEverythingMessageOf';

type Params = {
  readonly getState: () => StopWorkState & ResumeState & Pick<AppStore, 'loadAutoTrees'>;
  readonly sessionIds: ReadonlyArray<SessionId>;
  readonly showToast: ShowToast;
  readonly already?: ReadonlyArray<StoppedAgent>;
};

export type StopEverythingResult = {
  readonly stopped: number;
  readonly stillRunning: number;
};

const NONE: ReadonlyArray<StoppedAgent> = [];

export const stopEverything = async ({
  getState,
  sessionIds,
  showToast,
  already = NONE,
}: Params): Promise<StopEverythingResult> => {
  const results = await Promise.all(
    sessionIds.map(async (sessionId) => ({
      sessionId,
      result: await stopAllRunningAgents({ getState, sessionId }),
    })),
  );
  await Promise.allSettled(sessionIds.map((sessionId) => getState().loadAutoTrees({ sessionId })));
  const agents = [
    ...already,
    ...results.flatMap(({ sessionId, result }) =>
      result.stoppedAgentIds.map((agentId): StoppedAgent => ({ sessionId, agentId })),
    ),
  ];
  const stopped = already.length + results.reduce((sum, { result }) => sum + result.stopped, 0);
  const stillRunning = results.reduce((sum, { result }) => sum + result.stillRunning, 0);
  const message = stopEverythingMessageOf({
    stopped,
    stillRunning,
    leads: stopped === 0 ? agents.length : 0,
  });
  if (stillRunning > 0) {
    showToast({
      kind: 'warning',
      message,
      persist: true,
      action: {
        label: NAMES.retry,
        onClick: () => {
          void stopEverything({ getState, sessionIds, showToast, already: agents });
        },
      },
    });
    return { stopped, stillRunning };
  }
  if (offerResume({ getState, agents, message, showToast }) === null) {
    showToast({ kind: 'info', message });
  }
  return { stopped, stillRunning };
};
