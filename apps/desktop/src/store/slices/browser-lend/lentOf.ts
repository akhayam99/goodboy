import type { BrowserLend, BrowserLendLastAct } from './types';

type Params = {
  readonly lend: BrowserLend;
  readonly before: BrowserLend | undefined;
};

type NewerActParams = {
  readonly first: BrowserLendLastAct | null;
  readonly second: BrowserLendLastAct | null;
};

const newerActOf = ({ first, second }: NewerActParams): BrowserLendLastAct | null => {
  if (first === null || second === null) {
    return first ?? second;
  }
  return second.at > first.at ? second : first;
};

export const lentOf = ({ lend, before }: Params): BrowserLend => {
  const kept = before?.origin === lend.origin ? before : null;
  return {
    tabId: lend.tabId,
    sessionId: lend.sessionId,
    origin: lend.origin,
    isCovered: lend.isCovered,
    canAct: lend.canAct,
    isActSupported: lend.isActSupported,
    lastAct: newerActOf({ first: lend.lastAct, second: kept?.lastAct ?? null }),
    now: lend.now,
    ask: lend.ask,
    isAtSignIn: lend.isAtSignIn,
    isAway: lend.isAway,
    place: lend.place,
    isInsecure: lend.isInsecure,
    isReady: lend.isReady,
    generation: lend.generation,
    askEnd: lend.askEnd,
  };
};
