import type {
  BrowserLend,
  BrowserLendActFacts,
  BrowserLendLastAct,
  BrowserLendRead,
  BrowserLendReadKind,
  TabLend,
} from './types';

type LentFacts = Pick<TabLend, 'tabId' | 'sessionId' | 'origin' | 'lastRead'> & BrowserLendActFacts;

type Params = {
  readonly lend: LentFacts;
  readonly before: BrowserLend | undefined;
};

type KindsParams = {
  readonly before: ReadonlyArray<BrowserLendReadKind>;
  readonly read: BrowserLendRead | null;
};

const kindsOf = ({ before, read }: KindsParams): ReadonlyArray<BrowserLendReadKind> => {
  if (read === null || before.includes(read.what)) {
    return before;
  }
  return [...before, read.what];
};

type NewerParams = {
  readonly first: BrowserLendRead | null;
  readonly second: BrowserLendRead | null;
};

const newerOf = ({ first, second }: NewerParams): BrowserLendRead | null => {
  if (first === null || second === null) {
    return first ?? second;
  }
  return second.at > first.at ? second : first;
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
  const kept = before?.state === 'lent' && before.origin === lend.origin ? before : null;
  return {
    tabId: lend.tabId,
    sessionId: lend.sessionId,
    origin: lend.origin,
    state: 'lent',
    endReason: null,
    lastRead: newerOf({ first: lend.lastRead, second: kept?.lastRead ?? null }),
    readKinds: kindsOf({ before: kept?.readKinds ?? [], read: lend.lastRead }),
    canAct: lend.canAct,
    isActSupported: lend.isActSupported,
    lastAct: newerActOf({ first: lend.lastAct, second: kept?.lastAct ?? null }),
    ask: lend.ask,
    isAtSignIn: lend.isAtSignIn,
    isAway: lend.isAway,
    isReady: lend.isReady,
    generation: lend.generation,
    askEnd: lend.askEnd,
  };
};
