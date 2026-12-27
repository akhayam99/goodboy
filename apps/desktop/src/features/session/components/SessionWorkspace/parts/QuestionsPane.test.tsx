// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { heldAnswerFor } from '../../../../context/testing/heldAnswerFor';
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
import { agentPlace, sessionPlace } from '../../../../../store/slices/navigation/place';
import { useOpenQuestions } from '../../../../context/components/QuestionsTab/useOpenQuestions';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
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
  requestQuestionFocus: vi.fn(),
  setAnswerIntent: vi.fn(),
  openDrawer: vi.fn(),
};

type SeedParams = {
  readonly open?: ReadonlyArray<OpenQuestion>;
  readonly answered?: ReadonlyArray<OpenQuestion>;
  readonly agents?: ReadonlyArray<Agent>;
  readonly loaded?: boolean;
};

const seed = ({
  open = [Q1, Q2, Q3],
  answered = [],
  agents = [PLANNER, REVIEWER],
  loaded = true,
}: SeedParams = {}) => {
  store.open = open;
  store.answered = answered;
  store.state = {
    ...actions,
    sessions: [SESSION],
    currentSessionId: SESSION_ID,
    drawer: null,
    providers: [],
    cliRequirements: [],
    agentKindOverride: {},
    sessionPhaseRuns: { [SESSION_ID]: agents },
    sessionOpenQuestions: loaded ? { [SESSION_ID]: open } : {},
    heldAnswers: [],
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

const row = (name: string) =>
  screen.getByRole('button', {
    name: (accessibleName) => accessibleName === name || accessibleName.startsWith(`${name}, `),
  });
const group = (name: string) => screen.getByRole('list', { name });
const answeredList = () =>
  document.querySelector<HTMLElement>('#answered-questions') ?? document.body;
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

  it('says only how many were answered when nothing waits, and opens them in place', () => {
    setup({ open: [], answered: [ANSWERED_A1, ANSWERED_A2] });
    const section = screen.getByRole('region', { name: 'Questions' });
    expect(section.hasAttribute('data-activity-questions')).toBe(true);
    expect(section.textContent).toBe('2 questions answered');
    expect(within(section).queryByRole('heading')).toBeNull();
    const line = screen.getByRole('button', { name: '2 questions answered' });
    expect(line.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(line);
    expect(line.getAttribute('aria-expanded')).toBe('true');
    expect(within(answeredList()).getAllByRole('button')).toHaveLength(2);

    fireEvent.click(line);
    expect(within(answeredList()).queryAllByRole('button')).toHaveLength(0);
  });

  it('shows what waits, then one quiet line for the answered, with no title and no chips', () => {
    setup({ answered: [ANSWERED_A1] });
    const headings = screen.getAllByRole('heading').map((node) => node.textContent);
    expect(headings).toEqual(['Needs you']);
    expect(document.querySelector('[data-list-grid-count]')?.textContent).toBe('3');
    expect(within(group('Needs you')).getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByText('Blocking')).toBeNull();
    expect(screen.getAllByRole('button').at(-1)?.textContent).toBe('1 question answered');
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

  it('opens a waiting question on its asker page and holds no answer box of its own', () => {
    setup();
    fireEvent.click(row('Which events should be retried?'));
    expect(screen.queryByRole('article')).toBeNull();
    expect(actions.navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: SESSION_ID, agentId: PLANNER.id }),
    });
    expect(actions.requestQuestionFocus).toHaveBeenCalledWith({ questionId: Q2.id });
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

  it('puts keyboard focus on the first waiting row', () => {
    setup();
    expect(document.activeElement).toBe(row('Which queue should retries run on?'));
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
    fireEvent.click(screen.getByRole('button', { name: '1 question answered' }));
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

  it('opens an answered question from its row on the Overview, one step after the list', () => {
    setup({ answered: [ANSWERED_A1] });
    fireEvent.click(screen.getByRole('button', { name: '1 question answered' }));
    fireEvent.click(row('Which branch should the fix land on?'));
    expect(actions.navigate).toHaveBeenCalledWith({
      to: sessionPlace({ sessionId: SESSION_ID }),
    });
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

  it('takes a question out of Needs you while its answer is on its way', () => {
    seed();
    store.state = {
      ...store.state,
      heldAnswers: [heldAnswerFor({ question: Q2, answer: 'Only failures' })],
    };
    render(<QuestionsPane session={SESSION} />);

    expect(within(group('Needs you')).getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: '1 question answered' })).toBeDefined();
  });
});
