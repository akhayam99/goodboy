import type { BrowserLend, BrowserLendRead, BrowserLendReadKind, TabLend } from './types';

type LentFacts = Pick<TabLend, 'tabId' | 'sessionId' | 'origin' | 'lastRead'>;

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

export const lentOf = ({ lend, before }: Params): BrowserLend => ({
  tabId: lend.tabId,
  sessionId: lend.sessionId,
  origin: lend.origin,
  state: 'lent',
  endReason: null,
  lastRead: lend.lastRead,
  readKinds: kindsOf({
    before: before?.state === 'lent' && before.origin === lend.origin ? before.readKinds : [],
    read: lend.lastRead,
  }),
});
