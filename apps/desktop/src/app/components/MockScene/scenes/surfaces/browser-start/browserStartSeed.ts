import type { BrowserCover } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import type { NextAction } from '../../../../../../features/auto/chat/nextActionOf';
import { proposalWordsOf } from '../../../../../../features/auto/chat/proposalWordsOf';
import { useAppStore } from '../../../../../../store';
import type { BrowserStart, TabLend } from '../../../../../../store/slices/browser-lend/types';
import { LONG_BRIEF, ONE_BLOCK_BRIEF } from './longBriefs';

const SITE = 'https://analytics.acme.test';
const LONG_SITE = 'https://analytics.eu-west.reports.harborline-payments-api.acme.test';
const STARTED_AT = Date.UTC(2026, 9, 13, 12, 21);
const SHORT_TASK = 'Read last week of visits and add a chart of the top pages';

type CardParams = {
  readonly key: string;
  readonly step: BrowserStart['step'] | null;
  readonly by?: BrowserStart['by'];
  readonly cover?: BrowserCover;
  readonly lend?: Partial<TabLend>;
  readonly error?: string;
  readonly site?: string;
  readonly task?: string;
  readonly goal?: string;
  readonly outline?: ReadonlyArray<string>;
};

type BrowserStartCard = Readonly<{
  sessionId: SessionId;
  action: NextAction;
  start: BrowserStart | null;
  lend: TabLend | null;
}>;

const cardOf = ({
  key,
  step,
  by = 'hand',
  cover,
  lend,
  error,
  site = SITE,
  task = SHORT_TASK,
  goal,
  outline = [],
}: CardParams): BrowserStartCard => {
  const sessionId = brandId<SessionId>({ value: `session-browser-${key}` });
  const delegationId = `delegation-browser-${key}`;
  const tabId = `tab-${key}`;
  const url = `${site}/`;
  return {
    sessionId,
    action: {
      delegationId,
      words: proposalWordsOf({
        goal: goal ?? null,
        outline,
        task,
        earlier: null,
        doneWhen: null,
        fallback: 'Scout',
      }),
      choices: [],
      browser: {
        url,
        site,
        tabId: null,
        isRestarted: false,
        ...(cover !== undefined && { cover }),
      },
    },
    start:
      step === null
        ? null
        : { delegationId, url, site, by, step, tabId, generation: 1, error: error ?? null },
    lend:
      lend === undefined
        ? null
        : {
            tabId,
            sessionId,
            origin: site,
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
            now: null,
            ...lend,
          },
  };
};

export const BROWSER_START_CARDS = {
  open: cardOf({ key: 'open', step: null }),
  brief: cardOf({
    key: 'brief',
    step: null,
    task: LONG_BRIEF,
    goal: 'Add the top pages of last week to the refunds report',
    outline: [
      'Open the refunds report',
      'Put the block at the end of its description',
      'Save, and check that the rest is unchanged',
    ],
  }),
  oldBrief: cardOf({ key: 'old-brief', step: null, task: LONG_BRIEF }),
  oneBlock: cardOf({ key: 'one-block', step: null, site: LONG_SITE, task: ONE_BLOCK_BRIEF }),
  signin: cardOf({ key: 'signin', step: 'waiting', lend: { isAtSignIn: true } }),
  moved: cardOf({ key: 'moved', step: 'waiting', lend: { place: LONG_SITE } }),
  insecure: cardOf({ key: 'insecure', step: 'waiting', lend: { isInsecure: true } }),
  alone: cardOf({
    key: 'alone',
    step: 'opening',
    by: 'level',
    goal: 'Put the block in the description of the refunds report',
    cover: {
      message: 'message-refunds',
      saidAt: 1,
      kind: 'save',
      sentence:
        'Put the block at the end of the description of the refunds report, with the top pages of last week and the two screenshots I attached.',
      pages: [`${SITE}/reports/refunds`],
      files: ['/scratch/one.png', '/scratch/two.png'],
      isAgain: false,
    },
  }),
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
