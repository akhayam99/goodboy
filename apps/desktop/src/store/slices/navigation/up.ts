import { backOf } from './backOf';
import { captureLocation } from './captureLocation';
import { closePlaceOf } from './closePlaceOf';
import { parentPlace } from './parentPlace';
import type { GetFn, SetFn } from './types';

export const up = (_set: SetFn, get: GetFn) => {
  return (): void => {
    const state = get();
    const { place, studio } = captureLocation({ state });
    if (studio !== null) {
      get().closeStudio();
      return;
    }
    if (place.at === 'session' && backOf({ state, sessionId: place.sessionId }) !== null) {
      get().backInSession({ sessionId: place.sessionId });
      return;
    }
    const parent = closePlaceOf({ place }) ?? parentPlace({ state, place });
    if (parent === null) {
      return;
    }
    get().upTo({ to: parent });
  };
};
