import type { AppStore } from '../../../store/store';
import { syncMicPause } from './syncMicPause';

type Params = {
  readonly isAway: boolean;
  readonly getState: () => AppStore;
};

export const setListeningAway = async ({ isAway, getState }: Params): Promise<void> => {
  const live = getState().voiceListening;
  if (live === null) {
    return;
  }
  if (live.isAway !== isAway) {
    getState().voiceListenAway({ token: live.token, isAway });
  }
  await syncMicPause({ getState });
};
