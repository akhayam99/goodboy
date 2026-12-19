import type { SessionId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';

type SessionParams = {
  readonly sessionId: SessionId;
};

type TabParams = {
  readonly tabId: string;
};

type SinceParams = TabParams & {
  readonly since: number;
};

const heardAt = new Map<string, number>();
let clock = 0;

export const browserLendWrites = {
  loads: createLatestOnly(),
  loadKey: ({ sessionId }: SessionParams) => `browser-lend-load:${sessionId}`,
  tabs: createLatestOnly(),
  tabKey: ({ tabId }: TabParams) => `browser-lend-tab:${tabId}`,
  beginLoad: (): number => {
    clock += 1;
    return clock;
  },
  hear: ({ tabId }: TabParams): void => {
    clock += 1;
    heardAt.set(tabId, clock);
  },
  wasHeardSince: ({ tabId, since }: SinceParams): boolean => (heardAt.get(tabId) ?? 0) > since,
};
