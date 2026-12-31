import type { AutoDelegation } from '@goodboy/db';
import type { BrowserStep } from '@goodboy/types';
import type { BrowserLend } from '../../../store/slices/browser-lend/types';
import { aDelegation, FIXTURE_SESSION } from './autoViewFixtures';

export const STEP_SITE = 'https://acme.test';
export const STEP_TAB = 'live-orders';

type StepParams = Partial<BrowserStep> & Pick<BrowserStep, 'what'>;

type DelegationParams = {
  readonly state: AutoDelegation['state'];
};

const GAP = 10_000;

export const aBrowserStep = ({ what, ...rest }: StepParams): BrowserStep => ({
  stepId: `step-${what}`,
  runId: null,
  site: STEP_SITE,
  what,
  label: null,
  option: null,
  characters: null,
  lines: null,
  files: [],
  isSave: false,
  isAsAsked: false,
  outcome: 'done',
  reason: null,
  startedAt: 0,
  at: 1000,
  ...rest,
});

export const browserStepsOf = (steps: ReadonlyArray<StepParams>): ReadonlyArray<BrowserStep> =>
  steps.map((step, index) =>
    aBrowserStep({
      stepId: `step-${index}`,
      startedAt: index * GAP,
      at: index * GAP + GAP / 2,
      ...step,
    }),
  );

export const aBrowserDelegation = ({ state }: DelegationParams): AutoDelegation => {
  const base = aDelegation({
    key: 'scout',
    role: 'scout',
    state,
    outcome: state === 'settled' ? 'completed' : null,
  });
  return {
    ...base,
    request: {
      ...base.request,
      browser: { url: `${STEP_SITE}/`, site: STEP_SITE, tabId: STEP_TAB },
    },
  };
};

export const STEP_LEND: BrowserLend = {
  tabId: STEP_TAB,
  sessionId: FIXTURE_SESSION,
  origin: STEP_SITE,
  canAct: true,
  isActSupported: true,
  lastAct: null,
  now: null,
  ask: null,
  isAtSignIn: false,
  isAway: false,
  place: null,
  isInsecure: false,
  isReady: true,
  generation: 1,
  askEnd: null,
};
