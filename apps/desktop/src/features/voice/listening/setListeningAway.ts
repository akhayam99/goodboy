import { toCommandError } from '../../../shared/lib/invokeCommand';
import type { AppStore } from '../../../store/store';
import { voiceListenPause } from '../commands/voiceListenPause';
import { voiceListenResume } from '../commands/voiceListenResume';
import { faultListening } from './faultListening';

type Params = {
  readonly isAway: boolean;
  readonly getState: () => AppStore;
};

const GONE = new Set(['unknown_capture', 'wrong_window']);

export const setListeningAway = async ({ isAway, getState }: Params): Promise<void> => {
  const live = getState().voiceListening;
  if (live === null || live.isAway === isAway) {
    return;
  }
  getState().voiceListenAway({ token: live.token, isAway });
  if (live.listenId === null) {
    return;
  }
  const target = { windowLabel: live.windowLabel, listenId: live.listenId };
  try {
    await (isAway ? voiceListenPause(target) : voiceListenResume(target));
  } catch (rejection: unknown) {
    const error = toCommandError(rejection);
    if (getState().voiceListening?.token !== live.token || error.kind === 'holding') {
      return;
    }
    if (GONE.has(error.kind)) {
      getState().voiceListenEnd({ note: null });
      return;
    }
    faultListening({ error, getState });
  }
};
