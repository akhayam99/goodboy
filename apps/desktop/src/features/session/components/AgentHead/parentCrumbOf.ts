import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../../store/types';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';
import { crumbsOf, type Crumb } from '../../../../store/slices/navigation/crumbsOf';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

export const parentCrumbOf = ({ state, sessionId }: Params): Crumb | null => {
  const { place } = captureLocation({ state });
  if (place.at !== 'session' || place.sessionId !== sessionId) {
    return null;
  }
  const crumbs = crumbsOf({ state, place });
  return crumbs.length < 3 ? null : (crumbs[crumbs.length - 2] ?? null);
};
