import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../../store/types';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';
import { crumbsOf, type Crumb } from '../../../../store/slices/navigation/crumbsOf';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly isPageNamed: boolean;
};

const NO_CRUMBS: ReadonlyArray<Crumb> = [];

export const sessionCrumbsOf = ({
  state,
  sessionId,
  isPageNamed,
}: Params): ReadonlyArray<Crumb> => {
  const { place } = captureLocation({ state });
  if (place.at !== 'session' || place.sessionId !== sessionId) {
    return NO_CRUMBS;
  }
  const crumbs = crumbsOf({ state, place });
  if (!isPageNamed || crumbs.length === 0) {
    return crumbs;
  }
  return crumbs.slice(0, -1);
};
