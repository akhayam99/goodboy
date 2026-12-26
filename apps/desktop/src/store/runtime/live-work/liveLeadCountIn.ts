import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { isTreeAtWork } from './isTreeAtWork';

type Params = {
  readonly state: Pick<AppStore, 'autoTreeViews'>;
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const liveLeadCountIn = ({ state, sessionIds }: Params): number =>
  sessionIds
    .flatMap((sessionId) => state.autoTreeViews[sessionId] ?? [])
    .filter((view) => isTreeAtWork(view)).length;
