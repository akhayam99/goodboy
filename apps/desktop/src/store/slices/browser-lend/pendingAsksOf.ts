import type { SessionId } from '@goodboy/types';
import type { BrowserLend, BrowserLendAsk } from './types';

export type PendingBrowserAsk = {
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly origin: string;
  readonly ask: BrowserLendAsk;
};

type Params = {
  readonly lends: Readonly<Record<string, BrowserLend>> | undefined;
};

const NO_ASKS: ReadonlyArray<PendingBrowserAsk> = [];

export const pendingAsksOf = ({ lends }: Params): ReadonlyArray<PendingBrowserAsk> => {
  if (lends === undefined) {
    return NO_ASKS;
  }
  return Object.values(lends)
    .flatMap((lend) =>
      lend.state === 'lent' && lend.canAct && lend.ask !== null
        ? [{ sessionId: lend.sessionId, tabId: lend.tabId, origin: lend.origin, ask: lend.ask }]
        : [],
    )
    .sort((left, right) => left.ask.askedAt - right.ask.askedAt);
};

export const firstAskedLendOf = ({ lends }: Params): BrowserLend | null => {
  const [first] = pendingAsksOf({ lends });
  return first === undefined ? null : (lends?.[first.tabId] ?? null);
};
