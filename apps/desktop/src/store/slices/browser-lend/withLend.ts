import type { SessionId } from '@goodboy/types';
import type { BrowserLend } from './types';

type Lends = Readonly<Record<SessionId, Readonly<Record<string, BrowserLend>>>>;

type PutParams = {
  readonly lends: Lends;
  readonly lend: BrowserLend;
};

type DropParams = {
  readonly lends: Lends;
  readonly sessionId: SessionId;
  readonly tabId: string;
};

export const withLend = ({ lends, lend }: PutParams): Lends => ({
  ...lends,
  [lend.sessionId]: { ...lends[lend.sessionId], [lend.tabId]: lend },
});

export const withoutLend = ({ lends, sessionId, tabId }: DropParams): Lends => {
  const own = lends[sessionId];
  if (own === undefined || own[tabId] === undefined) {
    return lends;
  }
  const rest = Object.fromEntries(Object.entries(own).filter(([key]) => key !== tabId));
  if (Object.keys(rest).length === 0) {
    return Object.fromEntries(Object.entries(lends).filter(([key]) => key !== sessionId));
  }
  return { ...lends, [sessionId]: rest };
};
