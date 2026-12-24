import type { SessionId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import type { NextAction } from '../../../../../../features/auto/chat/nextActionOf';
import { useAppStore } from '../../../../../../store';
import type { BrowserStart, TabLend } from '../../../../../../store/slices/browser-lend/types';

const SITE = 'https://analytics.acme.test';
const LONG_SITE = 'https://analytics.eu-west.reports.harborline-payments-api.acme.test';
const STARTED_AT = Date.UTC(2026, 9, 13, 12, 21);

type CardParams = {
  readonly key: string;
  readonly step: BrowserStart['step'] | null;
  readonly lend?: Partial<TabLend>;
  readonly error?: string;
};

type BrowserStartCard = Readonly<{
  sessionId: SessionId;
  action: NextAction;
  start: BrowserStart | null;
  lend: TabLend | null;
}>;

const cardOf = ({ key, step, lend, error }: CardParams): BrowserStartCard => {
  const sessionId = brandId<SessionId>({ value: `session-browser-${key}` });
  const delegationId = `delegation-browser-${key}`;
  const tabId = `tab-${key}`;
  const url = `${SITE}/`;
  return {
    sessionId,
    action: {
      delegationId,
      title: 'Read last week of visits and add a chart of the top pages',
      choices: [],
      browser: { url, site: SITE, tabId: null, isRestarted: false },
    },
    start:
      step === null
        ? null
        : { delegationId, url, site: SITE, step, tabId, generation: 1, error: error ?? null },
    lend:
      lend === undefined
        ? null
        : {
            tabId,
            sessionId,
            origin: SITE,
            lentAt: STARTED_AT,
            lastRead: null,
            canAct: true,
            isActSupported: true,
            lastAct: null,
            ask: null,
            isAtSignIn: false,
            isAway: false,
            place: null,
            isInsecure: false,
            isReady: false,
            generation: 1,
            askEnd: null,
            ...lend,
          },
  };
};

export const BROWSER_START_CARDS = {
  open: cardOf({ key: 'open', step: null }),
  signin: cardOf({ key: 'signin', step: 'waiting', lend: { isAtSignIn: true } }),
  moved: cardOf({ key: 'moved', step: 'waiting', lend: { place: LONG_SITE } }),
  insecure: cardOf({ key: 'insecure', step: 'waiting', lend: { isInsecure: true } }),
  failed: cardOf({
    key: 'failed',
    step: 'failed',
    error: 'The page did not open. Check the address.',
  }),
} satisfies Readonly<Record<string, BrowserStartCard>>;

export type BrowserStartState = keyof typeof BROWSER_START_CARDS;

type SeedParams = {
  readonly card: BrowserStartCard;
};

export const seedBrowserStart = ({ card }: SeedParams): void => {
  const { sessionId, start, lend } = card;
  useAppStore.setState({
    browserSessionTabs: { [sessionId]: [] },
    browserStarts: start === null ? {} : { [sessionId]: start },
    browserLends: lend === null ? {} : { [sessionId]: { [lend.tabId]: lend } },
  });
};
