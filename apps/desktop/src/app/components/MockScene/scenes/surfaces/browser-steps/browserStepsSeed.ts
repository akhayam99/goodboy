import { brandId, type BrowserStep, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import {
  aBrowserDelegation,
  browserStepsOf,
  STEP_LEND,
  STEP_SITE,
  STEP_TAB,
} from '../../../../../../features/auto/testing/browserStepFixtures';
import { aView, FIXTURE_SESSION } from '../../../../../../features/auto/testing/autoViewFixtures';
import { useAppStore } from '../../../../../../store';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';
import type { BrowserTab } from '../../../../../../store/slices/browser/types';
import type { BrowserLend } from '../../../../../../store/slices/browser-lend/types';

const LONG_LABEL =
  'Description of the refund that the payments team of Harborline sends to the customer after the second review';
const LONG_FILE =
  'northwind-refunds-of-the-second-quarter-after-review-by-the-payments-team.final.csv';

const EDIT = browserStepsOf([
  { what: 'open' },
  { what: 'follow', label: 'Orders' },
  { what: 'read' },
  { what: 'read' },
  { what: 'scroll', option: 'down' },
  { what: 'click', label: 'Edit' },
  { what: 'type', label: 'Title', characters: 32, lines: 1 },
  { what: 'type', label: 'Description', characters: 640, lines: 14 },
  { what: 'choose', label: 'Status', option: 'Paid' },
]);

const SAVED = [
  ...EDIT,
  ...browserStepsOf([{ what: 'click', label: 'Save', isSave: true }]).map((step) => ({
    ...step,
    stepId: 'step-save',
    startedAt: 170_000,
    at: 171_000,
  })),
];

const FAILED = browserStepsOf([
  { what: 'open' },
  { what: 'click', label: 'Edit', outcome: 'failed', reason: 'gone' },
  { what: 'read' },
  { what: 'click', label: 'Edit order' },
  { what: 'empty', label: 'Note' },
  { what: 'attach', label: 'Images', files: ['receipt.png', LONG_FILE] },
  { what: 'click', label: 'Send', outcome: 'refused' },
  { what: 'enter', label: 'Search' },
]);

const MANY = browserStepsOf(
  Array.from({ length: 40 }, (_, index) =>
    index % 9 === 4
      ? {
          what: 'choose' as const,
          label: LONG_LABEL,
          option: 'Northwind',
          outcome: 'failed' as const,
          reason: 'noOption' as const,
        }
      : { what: 'type' as const, label: `${LONG_LABEL} ${index + 1}`, characters: 1240, lines: 1 },
  ),
);

type Seed = Readonly<{
  steps: ReadonlyArray<BrowserStep>;
  lend: Partial<BrowserLend> | null;
  isOver: boolean;
  isTabShown: boolean;
}>;

const TAB: BrowserTab = {
  id: 'orders',
  sessionId: FIXTURE_SESSION,
  projectId: null,
  url: `${STEP_SITE}/orders`,
  title: 'Orders',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const NOW = {
  stepId: 'step-now',
  what: 'type',
  label: 'Description',
  option: null,
  characters: null,
  lines: null,
  files: [],
  startedAt: 200_000,
} as const satisfies BrowserLend['now'];

export const BROWSER_STEPS_SEEDS = {
  work: { steps: EDIT.slice(0, -2), lend: { now: NOW }, isOver: false, isTabShown: true },
  ask: {
    steps: EDIT,
    lend: {
      ask: {
        id: 'ask-send',
        kind: 'click',
        label: 'Send refund',
        text: null,
        askedAt: 1,
        also: null,
        to: null,
        fields: [
          { label: 'Customer', value: 'Northwind' },
          { label: 'Amount', value: '42.00' },
        ],
        moreFields: 0,
        isReplacing: false,
        because: null,
      },
    },
    isOver: false,
    isTabShown: false,
  },
  closed: { steps: SAVED, lend: null, isOver: true, isTabShown: false },
  failed: { steps: FAILED, lend: {}, isOver: false, isTabShown: true },
  failedClosed: { steps: FAILED, lend: null, isOver: true, isTabShown: false },
  many: {
    steps: MANY,
    lend: { now: { ...NOW, label: LONG_LABEL } },
    isOver: false,
    isTabShown: true,
  },
  old: { steps: [], lend: null, isOver: true, isTabShown: false },
} satisfies Readonly<Record<string, Seed>>;

export type BrowserStepsState = keyof typeof BROWSER_STEPS_SEEDS;

type Params = {
  readonly state: BrowserStepsState;
};

export const seedBrowserSteps = ({ state }: Params): AutoTreeView => {
  const { steps, lend, isOver, isTabShown }: Seed = BROWSER_STEPS_SEEDS[state];
  const delegation = aBrowserDelegation({ state: isOver ? 'settled' : 'running' });
  const view = aView({ phase: isOver ? 'done' : 'waiting', delegations: [delegation] });
  useAppStore.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    browserSteps: { [delegation.childAgentId]: steps },
    agentTurnState: isOver
      ? {}
      : {
          [delegation.childAgentId]: {
            kind: 'running',
            runId: brandId<ProviderRunId>({ value: 'run-orders' }),
            startedAt: brandId<IsoDateTime>({ value: '2026-10-16T09:00:00.000Z' }),
          },
        },
    browserLends:
      lend === null ? {} : { [FIXTURE_SESSION]: { [STEP_TAB]: { ...STEP_LEND, ...lend } } },
    browserSessionTabs: { [FIXTURE_SESSION]: [TAB] },
    browserActiveTab: { [FIXTURE_SESSION]: TAB.id },
    browserLiveTabs: { [FIXTURE_SESSION]: { [TAB.id]: STEP_TAB } },
    drawer: null,
  });
  if (isTabShown) {
    useAppStore
      .getState()
      .openDrawer({ kind: 'browser', sessionId: FIXTURE_SESSION, payload: null });
  }
  return view;
};
