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
import { QUESTION_DELEGATE_SOURCE_KIND } from '../../../context/questionDelegate';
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
  sendTurn = vi.fn<State['sendTurn']>(async ({ onStarted }) => {
    onStarted?.();
    return { blockedOverBudget: false };
  });
  useAppStore.setState({
    sendTurn,
    sessionPhaseRuns: {
      [SESSION_ID]: [
        buildStoryAgent({
          id: DELEGATE,
          sessionId: SESSION_ID,
          name: 'answer: Use Postgres or SQLite?',
          sourceKind: QUESTION_DELEGATE_SOURCE_KIND,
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
    screen.getByText('You answered:');
    screen.getByText('Postgres');
  });

  it('settles an answered question to a neutral row with no warning rail', () => {
    show(answered());

    expect(screen.getByRole('button').closest('.border-l-2')).toBeNull();
    const warningBorder = tintClasses(CONCEPT_TONE.questions).border;
    expect(document.body.innerHTML.includes(warningBorder)).toBe(false);
  });

  it('collapses a question you answered to a single row until it is expanded', () => {
    show(answered({ userAnswer: 'Postgres, because the migration path is shorter' }));

    screen.getByText('You answered');
    screen.getByText('Postgres, because the migration path is shorter');
    expect(screen.queryByText('Use Postgres or SQLite?')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    screen.getByText('Use Postgres or SQLite?');
  });

  it('falls back to a generic agent label when the answering agent is gone', () => {
    show(
      answered({
        answerSource: 'agent',
        answeredByAgentId: brandId<AgentId>({ value: 'deleted-1' }),
      }),
    );

    fireEvent.click(screen.getByRole('button'));
    screen.getByText('Agent answered:');
    expect(screen.queryByText('You answered:')).toBeNull();
  });

  it('renders the agent-resolved sentinel as a muted variant', () => {
    show(answered({ userAnswer: '[resolved by agent]' }));

    fireEvent.click(screen.getByText('Use Postgres or SQLite?'));
    screen.getByText('resolved by agent');
    expect(screen.queryByText('You answered:')).toBeNull();
  });
});

describe('an answer from the agent that knows the product', () => {
  it('stays open in the thread and names the model, never the question a second time', () => {
    show(byDelegate());

    screen.getByText('Agent answered:');
    expect(screen.getAllByText(/Use Postgres or SQLite\?/)).toHaveLength(1);
    screen.getByText('Sonnet 5.5');
    screen.getByText('Your answer goes as the next turn.');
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
