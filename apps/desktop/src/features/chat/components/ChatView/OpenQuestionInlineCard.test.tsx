// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { tintClasses } from '@goodboy/ui';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { OpenQuestionInlineCard } from './OpenQuestionInlineCard';

type State = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'sess-1' });
const ASKER = brandId<AgentId>({ value: 'agent-1' });
const DELEGATE = brandId<AgentId>({ value: 'child-1' });

let useAppStore: StoryStore;
let sendTurn: ReturnType<typeof vi.fn<State['sendTurn']>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const baseQuestion: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'oq-1' }),
  sessionId: SESSION_ID,
  text: 'Use Postgres or SQLite?',
  suggestedAnswers: ['Postgres', 'SQLite'],
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdByAgentId: ASKER,
  turnOrdinal: 1,
  createdAt: brandId<IsoDateTime>({ value: '2026-06-13T00:00:00.000Z' }),
};

const answered = (overrides: Partial<OpenQuestion> = {}): OpenQuestion => ({
  ...baseQuestion,
  status: 'answered',
  userAnswer: 'Postgres',
  answeredAt: brandId<IsoDateTime>({ value: '2026-06-13T00:05:00.000Z' }),
  ...overrides,
});

const byDelegate = (): OpenQuestion =>
  answered({ answerSource: 'agent', answeredByAgentId: DELEGATE });

const show = (question: OpenQuestion) =>
  render(<OpenQuestionInlineCard question={question} sessionId={SESSION_ID} />);

beforeEach(async () => {
  await resetStoryStore();
  sendTurn = vi.fn<State['sendTurn']>(async () => ({ blockedOverBudget: false }));
  useAppStore.setState({
    sendTurn,
    sessionPhaseRuns: {
      [SESSION_ID]: [
        buildStoryAgent({
          id: DELEGATE,
          sessionId: SESSION_ID,
          name: 'answer: Use Postgres or SQLite?',
          providerOverride: 'anthropic',
          modelOverride: 'claude-sonnet-5-5',
        }),
      ],
    },
  });
});
afterEach(cleanup);

describe('OpenQuestionInlineCard', () => {
  it('draws nothing for an open question, which is answered on the Overview tile', () => {
    const { container } = show(baseQuestion);

    expect(container.firstChild).toBeNull();
  });

  it('renders an answered question as a read-only record with the user answer', () => {
    const { container } = show(answered());

    expect(container.querySelector('[data-oq-anchor="oq-1"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Answer differently' })).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('You answered:')).toBeDefined();
    expect(screen.getByText('Postgres')).toBeDefined();
  });

  it('settles an answered question to a neutral row with no warning rail', () => {
    show(answered());

    expect(screen.getByRole('button').closest('.border-l-2')).toBeNull();
    const warningBorder = tintClasses(CONCEPT_TONE.questions).border;
    expect(document.body.innerHTML.includes(warningBorder)).toBe(false);
  });

  it('collapses a question you answered to a single row until it is expanded', () => {
    show(answered({ userAnswer: 'Postgres, because the migration path is shorter' }));

    expect(screen.getByText('You answered')).toBeDefined();
    expect(screen.getByText('Postgres, because the migration path is shorter')).toBeDefined();
    expect(screen.queryByText('Use Postgres or SQLite?')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Use Postgres or SQLite?')).toBeDefined();
  });

  it('falls back to a generic agent label when the answering agent is gone', () => {
    show(
      answered({
        answerSource: 'agent',
        answeredByAgentId: brandId<AgentId>({ value: 'deleted-1' }),
      }),
    );

    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Agent answered:')).toBeDefined();
    expect(screen.queryByText('You answered:')).toBeNull();
  });

  it('renders the agent-resolved sentinel as a muted variant', () => {
    show(answered({ userAnswer: '[resolved by agent]' }));

    fireEvent.click(screen.getByText('Use Postgres or SQLite?'));
    expect(screen.getByText('resolved by agent')).toBeDefined();
    expect(screen.queryByText('You answered:')).toBeNull();
  });
});

describe('an answer from the agent that knows the product', () => {
  it('stays open in the thread, names the agent and its model', () => {
    show(byDelegate());

    expect(screen.getByText('answer: Use Postgres or SQLite? answered for you:')).toBeDefined();
    expect(screen.getByText('Sonnet 5.5')).toBeDefined();
    expect(screen.getByText('Your answer goes as the next turn.')).toBeDefined();
  });

  it('sends your answer as the next turn with Answer differently', async () => {
    show(byDelegate());
    useAppStore.setState({ sessionAnsweredQuestions: { [SESSION_ID]: [byDelegate()] } });

    fireEvent.click(screen.getByRole('button', { name: 'Answer differently' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), {
      target: { value: 'SQLite, it runs in the app' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send answer' }));

    expect(await screen.findByText('Your answer went as the next turn.')).toBeDefined();
    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(String(sendTurn.mock.calls[0]?.[0]?.content)).toContain(
      'My answer instead: SQLite, it runs in the app',
    );
  });
});
