// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type {
  Agent,
  AgentId,
  IsoDateTime,
  OpenQuestion,
  OpenQuestionId,
  Session,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';

const { store } = vi.hoisted(() => ({
  store: {
    state: {} as Record<string, unknown>,
    open: [] as ReadonlyArray<unknown>,
    answered: [] as ReadonlyArray<unknown>,
  },
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));
vi.mock('@tauri-apps/plugin-sql', () => ({
  default: { load: vi.fn().mockResolvedValue({}) },
}));

vi.mock('../../../../../store', async () => ({
  ...(await import('../../../../../store/slices/navigation/place')),
  EMPTY_ARRAY: [] as never[],
  useAppStore: Object.assign((selector: (s: unknown) => unknown) => selector(store.state), {
    getState: () => store.state,
  }),
  useSessionOpenQuestions: () => store.open,
  useSessionAnsweredQuestions: () => store.answered,
}));

vi.mock('@goodboy/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@goodboy/ui')>()),
  PaneShell: (props: { title: string; meta?: string; children: ReactNode }) => (
    <div data-testid="pane-shell" data-title={props.title} data-meta={props.meta}>
      <h1>{props.title}</h1>
      {props.children}
    </div>
  ),
}));

import { PaneSwap } from '@goodboy/ui';
import { questionPlace } from '../../../../../store/slices/navigation/place';
import { useOpenQuestions } from '../../../../context/components/QuestionsTab/useOpenQuestions';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { QuestionDrawer } from '../../QuestionDrawer';
import { QuestionsPane } from './QuestionsPane';

const NOW = '2026-09-28T10:00:00.000Z' as IsoDateTime;
const SESSION_ID = 'sess_1' as SessionId;
const SESSION = {
  id: SESSION_ID,
  workspaceId: 'ws_1' as WorkspaceId,
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
} as unknown as Session;

const agent = (id: string, name: string, extra: Partial<Agent> = {}): Agent =>
  ({
    id: id as AgentId,
    sessionId: SESSION_ID,
    ordinal: 0,
    name,
    status: 'running',
    ...extra,
  }) as Agent;

const question = (
  id: string,
  text: string,
  askerId: string,
  extra: Partial<OpenQuestion> = {},
): OpenQuestion =>
  ({
    id: id as OpenQuestionId,
    sessionId: SESSION_ID,
    createdByAgentId: askerId as AgentId,
    text,
    suggestedAnswers: ['Yes', 'No'],
    isBlocking: false,
    userAnswer: null,
    status: 'open',
    createdAt: NOW,
    ...extra,
  }) as OpenQuestion;

const PLANNER = agent('planner', 'Planner');
const REVIEWER = agent('reviewer', 'Reviewer');
const Q1 = question('q1', 'Which queue should retries run on?', 'planner', { isBlocking: true });
const Q2 = question('q2', 'Which events should be retried?', 'planner');
const Q3 = question('q3', 'Keep the old dispatch path?', 'reviewer');

const actions = {
  answerOpenQuestions: vi.fn().mockResolvedValue(undefined),
  dismissOpenQuestion: vi.fn().mockResolvedValue(undefined),
  restoreDismissedOpenQuestion: vi.fn().mockResolvedValue(undefined),
  loadSessionOpenQuestions: vi.fn().mockResolvedValue(undefined),
  loadSessionAnsweredQuestions: vi.fn().mockResolvedValue(undefined),
  spawnQuestionDelegates: vi.fn().mockResolvedValue([]),
  takeQuestionBack: vi.fn(),
  navigate: vi.fn(),
  setAnswerIntent: vi.fn(),
  openDrawer: vi.fn(),
};

type SeedParams = {
  readonly open?: ReadonlyArray<OpenQuestion>;
  readonly answered?: ReadonlyArray<OpenQuestion>;
  readonly agents?: ReadonlyArray<Agent>;
  readonly loaded?: boolean;
  readonly openedId?: OpenQuestionId | null;
};

const seed = ({
  open = [Q1, Q2, Q3],
  answered = [],
  agents = [PLANNER, REVIEWER],
  loaded = true,
  openedId = null,
}: SeedParams = {}) => {
  store.open = open;
  store.answered = answered;
  store.state = {
    ...actions,
    sessions: [SESSION],
    currentSessionId: SESSION_ID,
    drawer:
      openedId === null
        ? null
        : { kind: 'question', sessionId: SESSION_ID, payload: { questionId: openedId } },
    providers: [],
    cliRequirements: [],
    agentKindOverride: {},
    sessionPhaseRuns: { [SESSION_ID]: agents },
    sessionOpenQuestions: loaded ? { [SESSION_ID]: open } : {},
    sessionAnsweredQuestions: loaded ? { [SESSION_ID]: answered } : {},
    sessionQuestionsLoadError: {},
    groupBySession: {},
    navigation: {},
    setGroupBy: vi.fn(),
    projects: [],
    sessionMounts: {},
    sessionProjectMounts: {},
    mountBranchObservations: {},
    prSeries: {},
  };
};

const setup = (params: SeedParams = {}) => {
  seed(params);
  render(<QuestionsPane session={SESSION} />);
};

type PaneParams = {
  readonly isQuestionsOpen: boolean;
};

const pane = ({ isQuestionsOpen }: PaneParams) => (
  <PaneSwap
    activeKey={isQuestionsOpen ? 'questions' : 'overview'}
    layers={[
      { key: 'overview', content: <div /> },
      ...(isQuestionsOpen
        ? [{ key: 'questions', content: <QuestionsPane session={SESSION} /> }]
        : []),
    ]}
    shouldFocusTitle
  />
);

const setupInPaneSwap = (params: SeedParams = {}) => {
  seed(params);
  const view = render(pane({ isQuestionsOpen: false }));
  view.rerender(pane({ isQuestionsOpen: true }));
  return view;
};

type DrawerParams = SeedParams & {
  readonly questionId: OpenQuestionId;
};

const setupDrawer = ({ questionId, ...params }: DrawerParams) => {
  seed({ openedId: questionId, ...params });
  return render(
    <QuestionDrawer sessionId={SESSION_ID} questionId={questionId} from={null} onClose={vi.fn()} />,
  );
};

const row = (name: string) =>
  screen.getByRole('button', {
    name: (accessibleName) => accessibleName === name || accessibleName.startsWith(`${name}, `),
  });
const group = (name: string) => screen.getByRole('list', { name });
const ANSWERED_A1 = question('a1', 'Which branch should the fix land on?', 'reviewer', {
  status: 'answered',
  userAnswer: 'main',
  answeredAt: NOW,
});
const ANSWERED_A2 = question('a2', 'Squash the commits before merge?', 'planner', {
  status: 'answered',
  userAnswer: 'Yes, one commit',
  answeredAt: NOW,
});

beforeEach(() => {
  useOpenQuestions.setState({
    drafts: {},
    staged: [],
    pendingUndo: null,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('QuestionsPane', () => {
  it('draws nothing until the questions load, so the Activity log keeps its own skeleton', () => {
    setup({ loaded: false });
    expect(screen.queryByRole('status', { name: 'Loading questions' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Questions' })).toBeNull();
  });

  it('draws no section on the Activity when nothing was ever asked', () => {
    setup({ open: [] });
    expect(screen.queryByRole('region', { name: 'Questions' })).toBeNull();
    expect(screen.queryByText('No questions yet')).toBeNull();
  });

  it('shows the answered questions in the Activity as a section of its own', () => {
    setup({ open: [], answered: [ANSWERED_A1] });
    const section = screen.getByRole('region', { name: 'Questions' });
    expect(within(section).getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(section.hasAttribute('data-activity-questions')).toBe(true);
    expect(within(section).getByRole('status').textContent).toBe(
      'Nothing waits for you. 1 answered.',
    );
  });

  it('lists Needs you then Answered on one grid, each counted from one', () => {
    setup({ answered: [ANSWERED_A1] });
    const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);
    expect(headings).toEqual(['Questions', 'Needs you', 'Answered']);
    expect(
      Array.from(document.querySelectorAll('[data-list-grid-count]')).map(
        (node) => node.textContent,
      ),
    ).toEqual(['3', '1']);
    expect(document.querySelectorAll('[data-list-grid]')).toHaveLength(2);
    expect(within(group('Needs you')).getAllByRole('button')).toHaveLength(3);
    expect(within(group('Answered')).queryAllByRole('button')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(within(group('Answered')).getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.queryByText('No questions')).toBeNull();
  });

  it('folds Answered behind its count once nothing waits, and Show opens it', () => {
    setup({ open: [], answered: [ANSWERED_A1, ANSWERED_A2] });
    expect(screen.queryByText('No questions yet')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Nothing waits for you. 2 answered.');
    expect(screen.queryByTestId('questions-filter-all')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 })[1]?.textContent).toBe('Answered');
    expect(document.querySelector('[data-list-grid-count]')?.textContent).toBe('2');
    expect(within(group('Answered')).queryAllByRole('button')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(within(group('Answered')).getAllByRole('button')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(within(group('Answered')).queryAllByRole('button')).toHaveLength(0);
  });

  it('keeps Answered folded while something waits, and Show opens it', () => {
    setup({ answered: [ANSWERED_A1, ANSWERED_A2] });
    expect(within(group('Answered')).queryAllByRole('button')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(within(group('Answered')).getAllByRole('button')).toHaveLength(2);
  });

  it('searches the answered questions by question and by answer', () => {
    setup({ answered: [ANSWERED_A1, ANSWERED_A2] });
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    const search = screen.getByRole('searchbox', { name: 'Search answered questions' });
    fireEvent.change(search, { target: { value: 'squash' } });
    expect(within(group('Answered')).getAllByRole('button')).toHaveLength(1);
    fireEvent.change(search, { target: { value: 'main' } });
    within(group('Answered')).getByRole('button', {
      name: (name) => name.startsWith('Which branch should the fix land on?'),
    });
    expect(within(group('Answered')).getAllByRole('button')).toHaveLength(1);
  });

  it('orders what waits with a blocking ask first, then the oldest', () => {
    const older = question('q-old', 'Is the old question first?', 'planner', {
      createdAt: brandId<IsoDateTime>({ value: '2026-09-27T10:00:00.000Z' }),
    });
    setup({ open: [Q2, older, Q1] });
    const titles = within(group('Needs you'))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label')?.split(', ')[0]);
    expect(titles).toEqual([
      'Which queue should retries run on?',
      'Is the old question first?',
      'Which events should be retried?',
    ]);
  });

  it('filters what waits by chip, and each chip counts the rows it shows', () => {
    setup();
    const all = screen.getByTestId('questions-filter-all');
    const blocking = screen.getByTestId('questions-filter-blocking');
    expect(all.textContent).toBe('All open3');
    expect(blocking.textContent).toBe('Blocking1');
    fireEvent.click(blocking);
    expect(within(group('Needs you')).getAllByRole('button')).toHaveLength(1);
    fireEvent.click(all);
    expect(within(group('Needs you')).getAllByRole('button')).toHaveLength(3);
  });

  it('answers a waiting question in its row, with no drawer', () => {
    setup();
    const waiting = row('Which events should be retried?');
    expect(screen.queryByRole('article')).toBeNull();
    fireEvent.click(waiting);
    const card = screen.getByRole('article', { name: 'Which events should be retried?' });
    within(card).getByText('Yes');
    expect(actions.navigate).not.toHaveBeenCalled();
    fireEvent.click(row('Which events should be retried?'));
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('opens the fold on the answered question the drawer shows', () => {
    setup({ open: [], answered: [ANSWERED_A1, ANSWERED_A2], openedId: ANSWERED_A1.id });
    expect(within(group('Answered')).getAllByRole('button')).toHaveLength(2);
  });

  it('names the run on the second line of a waiting row, and says nothing twice', () => {
    const run = agent('implementer-run', 'Add the stuck-delivery banner');
    const asked = question('q-run', 'Which copy should the banner use?', 'implementer-run');
    setup({ open: [asked, Q1], agents: [PLANNER, run] });
    const named = row('Which copy should the banner use?');
    expect(named.getAttribute('aria-label')).toBe(
      'Which copy should the banner use?, Generalist · Add the stuck-delivery banner',
    );
    expect(row('Which queue should retries run on?').getAttribute('aria-label')).toBe(
      'Which queue should retries run on?, Planner',
    );
  });

  it('puts keyboard focus on the first waiting row once, and not when a question is open', () => {
    setup();
    expect(document.activeElement).toBe(row('Which queue should retries run on?'));
    cleanup();
    setup({ openedId: Q2.id });
    expect(document.activeElement).toBe(document.body);
  });

  it('moves focus from the pane title to the first waiting row on a normal door', () => {
    setupInPaneSwap();
    expect(document.activeElement).toBe(row('Which queue should retries run on?'));
  });

  it('does not take focus from a field the user is typing in', () => {
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.focus();
    setupInPaneSwap();
    expect(document.activeElement).toBe(field);
    field.remove();
  });

  it('does not take focus back from a row the user moved to when it rerenders', () => {
    const { rerender } = setupInPaneSwap();
    const second = row('Which events should be retried?');
    act(() => second.focus());
    seed({ open: [Q2, Q1, Q3] });
    rerender(pane({ isQuestionsOpen: true }));
    expect(document.activeElement).toBe(second);
  });

  it('reads a row as the question with its answer and the asker on a second line, and the age', () => {
    setup({ answered: [ANSWERED_A1] });
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    const answered = row('Which branch should the fix land on?');
    const cells = Array.from(answered.querySelectorAll<HTMLElement>('[data-list-grid-cell]'));
    expect(cells.map((cell) => cell.getAttribute('data-list-grid-cell'))).toEqual([
      'state',
      'title',
      'age',
    ]);
    const lines = Array.from(cells[1]?.querySelectorAll<HTMLElement>('.truncate') ?? []).map(
      (line) => line.textContent,
    );
    expect(lines).toEqual(['Which branch should the fix land on?', 'You: main · Reviewer']);
    expect(cells[2]?.textContent).toBe(formatAge({ from: NOW, now: Date.now() }));
    within(answered).getByRole('img', { name: 'Answered' });
  });

  it('gives every row a dot in its own first cell, Blocking for an ask that holds the run', () => {
    setup();
    const blocking = row('Which queue should retries run on?');
    const quiet = row('Which events should be retried?');
    expect(within(blocking).getByRole('img', { name: 'Blocking' })).toBeDefined();
    expect(within(quiet).queryByRole('img', { name: 'Blocking' })).toBeNull();
    within(quiet).getByRole('img', { name: 'Waiting' });
    for (const asked of [blocking, quiet]) {
      expect(asked.querySelector('[data-list-grid-cell="state"] [role="img"]')).not.toBeNull();
    }
  });

  it('opens an answered question from its row on its address, one step after the list', () => {
    setup({ answered: [ANSWERED_A1] });
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(row('Which branch should the fix land on?'));
    expect(actions.navigate).toHaveBeenCalledWith({
      to: questionPlace({ sessionId: SESSION_ID, questionId: ANSWERED_A1.id }),
      mode: 'push',
    });
  });

  it('switches to another answered question from its row in place, so Close still leaves the list', () => {
    setup({ openedId: ANSWERED_A2.id, answered: [ANSWERED_A1, ANSWERED_A2] });
    fireEvent.click(row('Which branch should the fix land on?'));
    expect(actions.navigate).toHaveBeenCalledWith({
      to: questionPlace({ sessionId: SESSION_ID, questionId: ANSWERED_A1.id }),
      mode: 'replace',
    });
  });

  it('marks the row whose question the drawer shows', () => {
    setup({ openedId: Q2.id });
    expect(row('Which events should be retried?').getAttribute('aria-current')).toBe('true');
    expect(row('Keep the old dispatch path?').getAttribute('aria-current')).toBeNull();
  });

  it('keeps a question an agent is answering under Needs you, saying so in gray', () => {
    const delegate = agent('delegate-1', 'answer: Keep the old dispatch path?', {
      sourceKind: 'open_question',
      sourceThreadId: 'q3',
      ordinal: 4,
    } as Partial<Agent>);
    setup({ agents: [PLANNER, REVIEWER, delegate] });
    expect(
      within(group('Needs you')).getByRole('button', {
        name: 'Keep the old dispatch path?, An agent is answering · Reviewer',
      }),
    ).toBeDefined();
  });
});

describe('QuestionDrawer', () => {
  it('names the asker once, in the head, and the card carries the question', () => {
    setupDrawer({ questionId: Q1.id });
    const card = screen.getByRole('article');
    expect(screen.getAllByText('Planner')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Open agent: Planner' }).textContent).toBe('Planner');
    expect(within(card).queryByText('Planner')).toBeNull();
    expect(screen.getAllByText('Which queue should retries run on?').length).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('starts with the Recommended answer picked, so Enter sends it', () => {
    const recommended = question('q-rec', 'Which queue should retries run on?', 'planner', {
      suggestedAnswers: ['Retry queue', 'Main queue'],
      recommendedAnswer: 'Main queue',
    });
    setupDrawer({ questionId: recommended.id, open: [recommended, Q2] });

    expect(screen.getByRole('radio', { name: 'Main queue' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.keyDown(screen.getByRole('article'), { key: 'Enter' });

    expect(useOpenQuestions.getState().staged).toEqual([recommended.id]);
    expect(actions.navigate).toHaveBeenCalledWith({
      to: questionPlace({ sessionId: SESSION_ID, questionId: Q2.id }),
      mode: 'replace',
    });
  });

  it('leaves a question with no Recommended answer unpicked', () => {
    setupDrawer({ questionId: Q1.id });

    expect(screen.getByRole('button', { name: 'Answer' }).hasAttribute('disabled')).toBe(true);
  });

  it('stages an answer and moves the drawer to the next waiting question', () => {
    setupDrawer({ questionId: Q1.id });
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
    expect(useOpenQuestions.getState().staged).toEqual([Q1.id]);
    expect(actions.answerOpenQuestions).not.toHaveBeenCalled();
    expect(actions.navigate).toHaveBeenCalledWith({
      to: questionPlace({ sessionId: SESSION_ID, questionId: Q2.id }),
      mode: 'replace',
    });
  });

  it('does not pull the user back when Send as message finishes after the drawer is gone', async () => {
    let finish: (isSent: boolean) => void = () => undefined;
    setupDrawer({ questionId: Q1.id });
    store.state = {
      ...store.state,
      sendQuestionAsMessage: () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    };
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Send as message' }));
    store.state = { ...store.state, drawer: null };
    await act(async () => {
      finish(true);
    });
    expect(actions.navigate).not.toHaveBeenCalled();
  });

  it('keeps Undo on a staged answer when its question is opened again', () => {
    useOpenQuestions.setState({ staged: [Q1.id] });
    setupDrawer({ questionId: Q1.id });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useOpenQuestions.getState().staged).toEqual([]);
  });

  it('sends the answers of one agent together once its last question is answered', async () => {
    const view = setupDrawer({ questionId: Q1.id });
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
    view.unmount();
    setupDrawer({ questionId: Q2.id });
    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
    await waitFor(() =>
      expect(actions.answerOpenQuestions).toHaveBeenCalledWith(
        SESSION_ID,
        [
          { id: 'q1', text: Q1.text, answer: 'Yes' },
          { id: 'q2', text: Q2.text, answer: 'No' },
        ],
        'planner',
      ),
    );
  });

  it('shows what was sent on an answered question', () => {
    setupDrawer({ questionId: ANSWERED_A1.id, answered: [ANSWERED_A1] });
    screen.getByText('Answered · sent to Reviewer');
  });

  it('dismisses a question and offers Undo in the drawer', async () => {
    const view = setupDrawer({ questionId: Q3.id });
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dismiss question' }));
    await waitFor(() => expect(actions.dismissOpenQuestion).toHaveBeenCalledWith(SESSION_ID, Q3));
    view.unmount();
    setupDrawer({ questionId: Q3.id, open: [Q1, Q2] });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(actions.restoreDismissedOpenQuestion).toHaveBeenCalledWith(SESSION_ID, Q3),
    );
  });

  it('says so when the question is no longer in the session', () => {
    setupDrawer({ questionId: ANSWERED_A2.id });
    screen.getByText('This question is no longer in this session.');
  });
});
