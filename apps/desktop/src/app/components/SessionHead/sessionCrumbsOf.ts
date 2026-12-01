import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { NAMES } from '../../../shared/utils/names';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { crumbsOf, type Crumb } from '../../../store/slices/navigation/crumbsOf';
import { BOARD_PLACE } from '../../../store/slices/navigation/place';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

const NO_CRUMBS: ReadonlyArray<Crumb> = [];

const BOARD_CRUMB: Crumb = { key: 'board', label: NAMES.board, place: BOARD_PLACE };

export const sessionCrumbsOf = ({ state, sessionId }: Params): ReadonlyArray<Crumb> => {
  const { place } = captureLocation({ state });
  if (place.at !== 'session' || place.sessionId !== sessionId) {
    return NO_CRUMBS;
  }
  const crumbs = crumbsOf({ state, place });
  return crumbs.length === 0 ? NO_CRUMBS : [BOARD_CRUMB, ...crumbs];
};
