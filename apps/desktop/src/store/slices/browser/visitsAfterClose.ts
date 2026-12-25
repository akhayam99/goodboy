import type { SessionId } from '@goodboy/types';
import type { BrowserVisitEnd, BrowserVisitedTab } from './types';

type Visits = Readonly<Record<SessionId, BrowserVisitedTab | null>>;

type Params = {
  readonly visits: Visits;
  readonly ownerSessionId: SessionId;
  readonly tabId: string | null;
  readonly end?: BrowserVisitEnd;
  readonly returnToId?: string | null;
};

export const visitsAfterClose = ({
  visits,
  ownerSessionId,
  tabId,
  end = 'closed',
  returnToId = null,
}: Params): Visits =>
  Object.fromEntries(
    Object.entries(visits).map(([hostId, visit]) => {
      const isHit =
        visit !== null &&
        visit.ownerSessionId === ownerSessionId &&
        (tabId === null || visit.tabId === tabId);
      if (!isHit) {
        return [hostId, visit];
      }
      if (tabId === null) {
        return [hostId, { ...visit, end }];
      }
      return [hostId, returnToId === null ? null : { ...visit, tabId: returnToId }];
    }),
  );
