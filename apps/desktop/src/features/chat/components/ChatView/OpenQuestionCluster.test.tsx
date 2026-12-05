// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  buildStorySession,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { OpenQuestionCluster } from './OpenQuestionCluster';

type State = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-scout' });
const AT = brandId<IsoDateTime>({ value: '2026-10-30T09:00:00.000Z' });

type AskParams = Omit<Partial<OpenQuestion>, 'id'> & {
  readonly id: string;
  readonly text: string;
};

const ask = ({ id, text, ...rest }: AskParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: SESSION_ID,
  createdByAgentId: AGENT_ID,
  text,
  suggestedAnswers: [],
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: AT,
  ...rest,
});

const DB_QUESTION = ask({
  id: 'oq-1',
  text: 'Use Postgres or SQLite?',
  suggestedAnswers: ['Postgres', 'SQLite'],
});

const CACHE_QUESTION = ask({ id: 'oq-2', text: 'Redis or Memcached?' });

let useAppStore: StoryStore;
let navigate: ReturnType<typeof vi.fn<State['navigate']>>;
let answerOpenQuestions: ReturnType<typeof vi.fn<State['answerOpenQuestions']>>;
let takeAnswerBack: ReturnType<typeof vi.fn<State['takeAnswerBack']>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 0 }, turn_quiet: [] });
  useOpenQuestions.setState({ drafts: {}, staged: [] });
  navigate = vi.fn<State['navigate']>();
  answerOpenQuestions = vi.fn<State['answerOpenQuestions']>(
    async (_sessionId, pairs, _askerId, onPersisted) => {
      onPersisted?.({ questionIds: pairs.map((pair) => pair.id) });
    },
  );
  takeAnswerBack = vi.fn<State['takeAnswerBack']>(async () => 'reopened');
  act(() => {
    useAppStore.setState({ navigate, answerOpenQuestions, takeAnswerBack });
  });
});

afterEach(cleanup);

const renderCluster = (questions: ReadonlyArray<OpenQuestion>) =>
  render(
    <ToastProvider>
      <OpenQuestionCluster questions={questions} sessionId={SESSION_ID} />
    </ToastProvider>,
  );

describe('OpenQuestionCluster', () => {
  it('opens each open question as an answer field in place, and never leaves the page', () => {
    renderCluster([DB_QUESTION, CACHE_QUESTION]);

    screen.getByRole('heading', { name: 'Use Postgres or SQLite?' });
    screen.getByRole('heading', { name: 'Redis or Memcached?' });
    expect(screen.getAllByRole('radio', { name: 'Postgres' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Answer' })).toHaveLength(2);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('answers where it shows and offers Undo, which takes the answer back', async () => {
    renderCluster([DB_QUESTION]);

    fireEvent.click(screen.getByRole('radio', { name: 'SQLite' }));
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));

    await waitFor(() =>
      expect(answerOpenQuestions).toHaveBeenCalledWith(
        SESSION_ID,
        [{ id: DB_QUESTION.id, text: DB_QUESTION.text, answer: 'SQLite' }],
        AGENT_ID,
        expect.any(Function),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(takeAnswerBack).toHaveBeenCalledWith({
        sessionId: SESSION_ID,
        questionIds: [DB_QUESTION.id],
      }),
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says so when the agent already started on the answer and Undo is too late', async () => {
    takeAnswerBack.mockResolvedValue('refused');
    renderCluster([DB_QUESTION]);

    fireEvent.click(screen.getByRole('radio', { name: 'Postgres' }));
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
    await waitFor(() => expect(answerOpenQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await screen.findByText('The agent already started on your answer');
  });

  it('shows a question an agent is answering as handed off, not as a field to fill', () => {
    act(() => {
      useAppStore.setState({
        sessionPhaseRuns: {
          [SESSION_ID]: [
            buildStoryAgent({
              id: brandId<AgentId>({ value: 'agent-delegate' }),
              sessionId: SESSION_ID,
              name: 'answer: Use Postgres or SQLite?',
              sourceKind: 'open_question',
              sourceThreadId: DB_QUESTION.id,
              status: 'running',
            }),
          ],
        },
      });
    });
    renderCluster([DB_QUESTION]);

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  it('shows only the text on an archived session, which has nothing to answer', () => {
    act(() => {
      useAppStore.setState({
        sessions: [
          buildStorySession({
            id: SESSION_ID,
            workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
            archivedAt: brandId<IsoDateTime>({ value: '2026-10-31T09:00:00.000Z' }),
          }),
        ],
      });
    });
    renderCluster([DB_QUESTION]);

    screen.getByText('Use Postgres or SQLite?');
    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  it('keeps an answered question as a collapsed record', () => {
    renderCluster([
      ask({ id: 'oq-9', text: 'Old question?', status: 'answered', userAnswer: 'yes' }),
      DB_QUESTION,
    ]);

    screen.getByText('You answered');
    expect(screen.getAllByRole('button', { name: 'Answer' })).toHaveLength(1);
  });
});
