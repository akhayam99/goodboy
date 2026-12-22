import type { ProviderRunId } from '@goodboy/types';
import type { AppState } from '../../../types';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { hasRunningWorkOf } from './hasRunningWorkOf';
import { sweepLiveRuns } from './sweepLiveRuns';

const LIVE_RUN_CHECK_MS = 15_000;

type WatchedState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'>;

type Params = {
  readonly get: () => WatchedState;
  readonly set: (update: (state: WatchedState) => Partial<WatchedState>) => void;
  readonly subscribe: (listener: (state: WatchedState) => void) => () => void;
};

export const watchLiveRuns = ({ get, set, subscribe }: Params): (() => void) => {
  let stopPoll: (() => void) | null = null;
  let isSweeping = false;
  let wasRunning = false;
  let previous: ReadonlySet<ProviderRunId> = new Set();
  let seenRuns = get().sessionPhaseRuns;
  let seenTurns = get().agentTurnState;

  const stopTimer = (): void => {
    stopPoll?.();
    stopPoll = null;
  };

  const tick = async (): Promise<void> => {
    if (isSweeping) {
      return;
    }
    isSweeping = true;
    try {
      previous = await sweepLiveRuns({ get, set, previous });
    } catch (error) {
      console.error('check the live runs failed', error);
    } finally {
      isSweeping = false;
    }
    if (previous.size === 0 && !hasRunningWorkOf({ state: get() })) {
      stopTimer();
    }
  };

  const sync = (): void => {
    const isRunning = hasRunningWorkOf({ state: get() });
    if (isRunning && stopPoll === null) {
      stopPoll = startPoll({
        run: () => void tick(),
        everyMs: LIVE_RUN_CHECK_MS,
        gate: 'always',
        isImmediate: false,
      });
    }
    if (!isRunning && wasRunning) {
      void tick();
    }
    wasRunning = isRunning;
  };

  sync();
  const unsubscribe = subscribe((state) => {
    if (state.sessionPhaseRuns === seenRuns && state.agentTurnState === seenTurns) {
      return;
    }
    seenRuns = state.sessionPhaseRuns;
    seenTurns = state.agentTurnState;
    sync();
  });

  return () => {
    unsubscribe();
    stopTimer();
  };
};
