import type { SessionId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';

type SessionParams = {
  readonly sessionId: SessionId;
};

type TabParams = {
  readonly tabId: string;
};

const heardTabs = new Set<string>();

export const browserLendWrites = {
  loads: createLatestOnly(),
  loadKey: ({ sessionId }: SessionParams) => `browser-lend-load:${sessionId}`,
  tabs: createLatestOnly(),
  tabKey: ({ tabId }: TabParams) => `browser-lend-tab:${tabId}`,
  beginLoad: (): void => {
    heardTabs.clear();
  },
  hear: ({ tabId }: TabParams): void => {
    heardTabs.add(tabId);
  },
  wasHeard: ({ tabId }: TabParams): boolean => heardTabs.has(tabId),
};
