import type { AppState } from '../../types';
import { lensPlace } from './canonicalLocation';
import { PLACE_ROWS } from './placeRows';
import type { Location, Place } from './types';

type Params = {
  readonly state: AppState;
  readonly location: Location;
};

export const withLatestRun = ({ state, location }: Params): Place => {
  const { place, focus } = location;
  const isRunsList =
    place.at === 'session' &&
    place.view.lens === 'workflows' &&
    place.view.agentId === null &&
    place.view.target === null;
  if (!isRunsList || focus.returnRows?.[PLACE_ROWS.runsStart] === 'open') {
    return place;
  }
  return lensPlace({ state, sessionId: place.sessionId, lens: 'workflows' });
};
