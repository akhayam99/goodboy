import type { VoiceFocusRef } from '@goodboy/types';
import { railPlaceOf } from '../../shared/navigation/railPlaceOf';
import { selectColumnPlace } from '../../shared/navigation/selectColumnPlace';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../store/store';
import { placeLabelOf } from './placeLabelOf';
import { PLACE_DESTINATIONS } from './placeDestinations';

type Params = {
  readonly state: AppStore;
};

export const placeRefOf = ({ state }: Params): VoiceFocusRef | null => {
  const label = placeLabelOf({ state });
  const sessionId =
    state.appStudio === null && state.currentSessionId !== null ? state.currentSessionId : null;
  if (sessionId !== null && sessionById(state.sessions, sessionId) !== undefined) {
    return { kind: 'session', id: sessionId, label };
  }
  const place = railPlaceOf({ place: selectColumnPlace({ state }) });
  const destination = PLACE_DESTINATIONS.find((candidate) => candidate === place);
  return destination === undefined ? null : { kind: 'place', id: destination, label };
};
