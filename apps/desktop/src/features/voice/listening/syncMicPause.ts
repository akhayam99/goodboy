import { toCommandError } from '../../../shared/lib/invokeCommand';
import type { AppStore } from '../../../store/store';
import { voiceListenPause } from '../commands/voiceListenPause';
import { voiceListenResume } from '../commands/voiceListenResume';
import { faultListening } from './faultListening';

type Params = {
  readonly getState: () => AppStore;
};

type Sync = {
  readonly token: string;
  isPaused: boolean;
  work: Promise<void>;
};

type Syncs = {
  live: Sync | null;
};

type ApplyParams = {
  readonly sync: Sync;
  readonly getState: () => AppStore;
};

const GONE = new Set(['unknown_capture', 'wrong_window']);

const syncs: Syncs = { live: null };

const applyPause = async ({ sync, getState }: ApplyParams): Promise<void> => {
  const live = getState().voiceListening;
  if (live === null || live.token !== sync.token || live.listenId === null) {
    return;
  }
  const isPaused = live.isAway || getState().voiceReplySpeaking !== null;
  if (isPaused === sync.isPaused) {
    return;
  }
  const target = { windowLabel: live.windowLabel, listenId: live.listenId };
  try {
    await (isPaused ? voiceListenPause(target) : voiceListenResume(target));
    sync.isPaused = isPaused;
  } catch (rejection: unknown) {
    const error = toCommandError(rejection);
    if (getState().voiceListening?.token !== sync.token || error.kind === 'holding') {
      return;
    }
    if (GONE.has(error.kind)) {
      getState().voiceListenEnd({ note: null });
      return;
    }
    faultListening({ error, getState });
  }
};

export const syncMicPause = async ({ getState }: Params): Promise<void> => {
  const live = getState().voiceListening;
  if (live === null) {
    return;
  }
  const sync =
    syncs.live !== null && syncs.live.token === live.token
      ? syncs.live
      : { token: live.token, isPaused: false, work: Promise.resolve() };
  syncs.live = sync;
  const run = sync.work.then(() => applyPause({ sync, getState }));
  sync.work = run;
  await run;
};
