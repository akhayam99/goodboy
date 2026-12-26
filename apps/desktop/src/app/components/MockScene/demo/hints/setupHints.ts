import {
  WIZARD_STEPS,
  type WizardStepId,
} from '../../../../../features/onboarding/OnboardingWizard/wizardSteps';
import type { AppStore } from '../../../../../store/store';
import { STORY_KEY_FIELD } from '../../scenes/story/storyKeyField';
import { always } from './always';
import type { BlockParams, DemoHint, HintCheck } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isAnyControl } from './isAnyControl';

const WIZARD = '[aria-label="Goodboy setup"]';
const CODEX_SIGN_IN = '[data-step="agents"] [data-demo-anchor="setup-agent-signin"]';
const AGENTS_CONTINUE = '[data-step="agents"] [data-demo-anchor="setup-continue"]';
const WORKSPACE_CREATE = '[data-step="workspace"] [data-demo-anchor="setup-create"]';
const OPEN_TOOLS = '[data-step="first-session"] [data-demo-anchor="setup-open-tools"]';
const LINEAR_CONNECT = '[data-step="tools"] button[aria-label="Connect Linear"]';
const TOOLS_CONTINUE = '[data-step="tools"] [data-demo-anchor="setup-continue"]';
const TASK_ROW = '[role="option"][aria-label^="HBL-412 "]';

type StateParams = {
  readonly state: AppStore;
};

type RootParams = {
  readonly root: Document;
};

type StepParams = {
  readonly step: WizardStepId;
};

type FirstParams = RootParams & {
  readonly selectors: ReadonlyArray<string>;
};

const stepIndexOf = ({ root }: RootParams): number => {
  const step = root.querySelector(WIZARD)?.getAttribute('data-step');
  return WIZARD_STEPS.findIndex((entry) => entry === step);
};

const isPastStep =
  ({ step }: StepParams): HintCheck =>
  ({ root }) =>
    stepIndexOf({ root }) > WIZARD_STEPS.indexOf(step);

const firstPresent = ({ root, selectors }: FirstParams): string | null =>
  selectors.find((selector) => hasElement({ root, selector })) ?? null;

const AGENTS_PATH = [CODEX_SIGN_IN, AGENTS_CONTINUE];
const CREATE_PATH = [WORKSPACE_CREATE, OPEN_TOOLS, AGENTS_CONTINUE];
const LINEAR_PATH = [LINEAR_CONNECT, STORY_KEY_FIELD, TOOLS_CONTINUE, ...CREATE_PATH];

const hasCodex = ({ state }: StateParams): boolean =>
  state.providers.some(
    (provider) => provider.id === 'codex' && provider.connection === 'connected',
  );

const isLanded = ({ root }: RootParams): boolean =>
  !hasElement({ root, selector: WIZARD }) && hasElement({ root, selector: TASK_ROW });

const isOffPath = ({ target }: BlockParams): boolean =>
  isAnyControl({ target }) || target.closest('[role="option"]') !== null;

export const SETUP_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'setup-agents',
    instruction: 'Claude is signed in. Press **Sign in** on Codex to add a second agent.',
    working: [{ text: 'Claude stays your default agent', when: always }],
    limitMs: 8000,
    chain: { selector: AGENTS_CONTINUE, delayMs: 800 },
    beat: 0,
    anchor: ({ root }) => firstPresent({ root, selectors: AGENTS_PATH }),
    isBlocked: isOffPath,
    revealWhen: ({ root }) => firstPresent({ root, selectors: AGENTS_PATH }) !== null,
    doneWhen: ({ state, root }) =>
      hasCodex({ state }) && stepIndexOf({ root }) > WIZARD_STEPS.indexOf('agents'),
  },
  {
    id: 'setup-create',
    instruction:
      'Press **Create** to keep payments-api, ledger-core and notify-relay together in Harborline.',
    working: [{ text: 'Harborline needs an issue source', when: always }],
    limitMs: 8000,
    chain: { selector: OPEN_TOOLS, delayMs: 900 },
    beat: 0,
    anchor: ({ root }) => firstPresent({ root, selectors: CREATE_PATH }),
    isBlocked: isOffPath,
    revealWhen: ({ root }) => firstPresent({ root, selectors: CREATE_PATH }) !== null,
    doneWhen: isPastStep({ step: 'first-session' }),
  },
  {
    id: 'setup-linear',
    instruction: 'Press **Connect** on Linear to bring its issues into Goodboy.',
    working: [{ text: 'Goodboy checks the demo key with Linear', when: always }],
    limitMs: 8000,
    beat: 0,
    anchor: ({ root }) => firstPresent({ root, selectors: LINEAR_PATH }),
    isBlocked: isOffPath,
    revealWhen: ({ root }) => firstPresent({ root, selectors: LINEAR_PATH }) !== null,
    doneWhen: isLanded,
  },
];
