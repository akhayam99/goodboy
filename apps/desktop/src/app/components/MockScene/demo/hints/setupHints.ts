import type { WizardStepId } from '../../../../../features/onboarding/OnboardingWizard/wizardSteps';
import { NAMES } from '../../../../../shared/utils/names';
import type { AppStore } from '../../../../../store/store';
import { STORY_TASK } from '../../scenes/story/storyContent';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { always } from './always';
import type { BlockParams, DemoHint, HintCheck } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isAnyControl } from './isAnyControl';

const WIZARD = '[aria-label="Goodboy setup"]';
const AGENTS = `${WIZARD} [data-demo-anchor="setup-agents"]`;
const USE = `${WIZARD}[data-step="workspace"] [data-demo-anchor="setup-use"]:not([disabled])`;
const LINEAR = `${WIZARD}[data-step="first-session"] button[aria-label="Connect Linear"]`;
const START = `${WIZARD} [data-demo-anchor="setup-first-start"]:not([disabled])`;

type StateParams = {
  readonly state: AppStore;
};

type SelectorParams = {
  readonly selector: string;
};

type StepParams = {
  readonly step: WizardStepId;
};

const isShown =
  ({ selector }: SelectorParams): HintCheck =>
  ({ root }) =>
    hasElement({ root, selector });

const isOffPath = ({ target }: BlockParams): boolean => isAnyControl({ target });

const isAtStep =
  ({ step }: StepParams): HintCheck =>
  ({ root }) =>
    hasElement({ root, selector: `${WIZARD}[data-step="${step}"]` });

const hasLinear = ({ state }: StateParams): boolean =>
  Object.values(state.workspaceIntegrations)
    .flat()
    .some((binding) => binding.provider === 'linear');

const isTaskWritten = ({ state }: StateParams): boolean =>
  state.currentWorkspaceId !== null &&
  state.sessionDrafts[state.currentWorkspaceId]?.workflowGoal === STORY_TASK;

const hasRun = ({ state }: StateParams): boolean =>
  state.sessions.some((session) => session.id === STORY_SESSION_ID);

const hasScout = ({ state }: StateParams): boolean =>
  (state.autoTreeViews[STORY_SESSION_ID]?.[0]?.delegations ?? []).length > 0;

const hasQuestion = ({ state }: StateParams): boolean =>
  (state.sessionOpenQuestions[STORY_SESSION_ID] ?? []).length > 0;

export const SETUP_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'pick-agent',
    instruction: 'Press the agent that works first.',
    working: [{ text: 'Looking for your code', when: always }],
    limitMs: 8000,
    beat: 0,
    anchor: AGENTS,
    isBlocked: isOffPath,
    revealWhen: isShown({ selector: AGENTS }),
    doneWhen: isAtStep({ step: 'workspace' }),
  },
  {
    id: 'use-workspace',
    instruction: 'Press **Use Harborline**, where you worked last.',
    working: [{ text: 'Making your workspace', when: always }],
    limitMs: 8000,
    beat: 0,
    anchor: USE,
    isBlocked: isOffPath,
    revealWhen: isShown({ selector: USE }),
    doneWhen: isAtStep({ step: 'first-session' }),
  },
  {
    id: 'connect-tool',
    instruction: 'Press **Linear** to bring your issues in.',
    working: [
      { text: 'Linear makes a key for the demo', when: always },
      { text: 'Writing a task for you', when: hasLinear },
    ],
    limitMs: 10_000,
    beat: 0,
    anchor: LINEAR,
    isBlocked: isOffPath,
    revealWhen: isShown({ selector: LINEAR }),
    doneWhen: isTaskWritten,
  },
  {
    id: 'start',
    instruction: `The task is written. Press **${NAMES.start}**.`,
    working: [
      { text: 'The Lead reads the task', when: always },
      { text: 'A Scout looks for the cause', when: hasScout },
    ],
    limitMs: 10_000,
    beat: 0,
    anchor: START,
    isBlocked: isOffPath,
    revealWhen: isShown({ selector: START }),
    doneWhen: ({ state }) => hasRun({ state }) && hasQuestion({ state }),
  },
];
