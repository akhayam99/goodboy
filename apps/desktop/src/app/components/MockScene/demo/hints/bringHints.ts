import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { AppStore } from '../../../../../store/store';
import { NAMES } from '../../../../../shared/utils/names';
import { always } from './always';
import type { BlockParams, DemoHint, HintProbe } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isAnyControl } from './isAnyControl';

type StateParams = {
  readonly state: AppStore;
};

type RootParams = {
  readonly root: Document;
};

const ISSUE = 'HBL-412';
const TASK_ROW = `[role="option"][aria-label^="${ISSUE} "]`;
const START_SESSION = '[data-demo-anchor="task-start"]';
const START = '[data-demo-anchor="draft-start"]';

const sessionIdsOf = ({ state }: StateParams): ReadonlySet<string> =>
  new Set(state.sessions.map((session) => session.id));

const hasNewIssueSession = ({ state, start }: HintProbe): boolean => {
  const known = sessionIdsOf({ state: start });
  return state.sessions.some(
    (session) =>
      !known.has(session.id) &&
      (state.sessionExternalTasks[session.id] ?? []).some((task) => task.identifier === ISSUE),
  );
};

const hasStoryQuestion = ({ state }: StateParams): boolean =>
  (state.sessionOpenQuestions[STORY_SESSION_ID] ?? []).length > 0;

const hasStoryScout = ({ state }: StateParams): boolean =>
  (state.autoTreeViews[STORY_SESSION_ID]?.[0]?.delegations ?? []).length > 0;

const isTaskRowSelected = ({ root }: RootParams): boolean =>
  root.querySelector(TASK_ROW)?.getAttribute('aria-selected') === 'true';

const isOffPath = ({ target }: BlockParams): boolean =>
  isAnyControl({ target }) || target.closest('[role="option"]') !== null;

const startAnchorOf = ({ root }: RootParams): string | null => {
  if (hasElement({ root, selector: START })) {
    return START;
  }
  return isTaskRowSelected({ root }) && hasElement({ root, selector: START_SESSION })
    ? START_SESSION
    : null;
};

export const BRING_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'bring-start',
    instruction: `Claude, Codex and Linear are ready: press **${NAMES.start}** to hand HBL-412 to your agents.`,
    working: [
      { text: 'Goodboy fills the brief from HBL-412', when: always },
      {
        text: 'The Lead reads the task',
        when: ({ state, start, root, isAnchorClicked }) =>
          hasNewIssueSession({ state, start, root, isAnchorClicked }),
      },
      { text: 'A Scout looks for the cause', when: hasStoryScout },
    ],
    limitMs: 8000,
    chain: { selector: START, delayMs: 800 },
    beat: 0,
    anchor: ({ root }) => startAnchorOf({ root }),
    recoveryAnchor: TASK_ROW,
    recovery: {
      instruction: 'Press HBL-412 to open it again and go on.',
    },
    isBlocked: isOffPath,
    revealWhen: ({ root }) =>
      hasElement({ root, selector: START }) ||
      hasElement({ root, selector: START_SESSION }) ||
      hasElement({ root, selector: TASK_ROW }),
    doneWhen: ({ state, start, root, isAnchorClicked }) =>
      hasNewIssueSession({ state, start, root, isAnchorClicked }) && hasStoryQuestion({ state }),
  },
];
