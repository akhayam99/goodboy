import type { BrowserLendAsk, TabLend } from '../../../../../../store/slices/browser-lend/types';
import { SESSION_ID } from '../../activityRunSeed';

export type BrowserLendSceneState = 'lend' | 'act' | 'act-ask' | 'act-write' | 'act-signin';

type Params = {
  readonly state: string;
};

const ACT_AT = new Date(2026, 12 - 1, 24, 14, 2).getTime();

const LONG_COMMENT = [
  'Northwind asked for the ledger-core export before the 31st.',
  'The payments-api retry is fixed in staging and the webhook',
  'from notify-relay now lands once per delivery.',
  '',
  'Cascadia confirmed the totals match their own report.',
  'Harborline can close the month as soon as Acme signs off.',
  'Please keep the receipt attached to the invoice.',
  'Next steps:',
  '1. Send the corrected invoice to Northwind.',
  '2. Ask Acme to approve the adjustment.',
  '3. Archive the old draft once both are done.',
  'Thank you for the quick turnaround.',
].join('\n');

const PAY_ASK: BrowserLendAsk = {
  id: 'mock-ask-1',
  kind: 'click',
  label: 'Pay $85.00',
  text: null,
  askedAt: ACT_AT,
  also: null,
  to: null,
  moreFields: 0,
  isReplacing: false,
  because: null,
  fields: [
    { label: 'Customer', value: 'Northwind' },
    { label: 'Amount', value: '$85.00' },
    { label: 'Reference', value: 'INV-2041' },
  ],
};

const WRITE_ASK: BrowserLendAsk = {
  id: 'mock-ask-2',
  kind: 'type',
  label: 'Comment',
  text: LONG_COMMENT,
  askedAt: ACT_AT,
  also: null,
  to: null,
  moreFields: 0,
  isReplacing: false,
  because: null,
  fields: [],
};

const WORKING: TabLend = {
  tabId: 'mock-live-mock-browser-checkout',
  sessionId: SESSION_ID,
  origin: 'http://localhost:5173',
  lentAt: 1,
  lastRead: null,
  canAct: true,
  isActSupported: true,
  isCovered: false,
  lastAct: null,
  ask: null,
  isAtSignIn: false,
  isAway: false,
  place: null,
  isInsecure: false,
  isReady: true,
  generation: 1,
  askEnd: null,
  now: null,
};

const LEND_OF: Readonly<Record<BrowserLendSceneState, TabLend>> = {
  lend: WORKING,
  act: {
    ...WORKING,
    lastAct: { at: ACT_AT, kind: 'type', label: 'Customer', text: 'Northwind 42' },
  },
  'act-ask': { ...WORKING, ask: PAY_ASK },
  'act-write': { ...WORKING, ask: WRITE_ASK },
  'act-signin': { ...WORKING, isAtSignIn: true, isReady: false },
};

export const browserLendsOf = ({ state }: Params): ReadonlyArray<TabLend> =>
  Object.entries(LEND_OF).flatMap(([key, lend]) => (key === state ? [lend] : []));
