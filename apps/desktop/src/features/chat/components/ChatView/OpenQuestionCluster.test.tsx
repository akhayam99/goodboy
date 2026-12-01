// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { questionPlace } from '../../../../store/slices/navigation/place';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  buildStorySession,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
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

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  navigate = vi.fn<State['navigate']>();
  act(() => {
    useAppStore.setState({ navigate });
  });
});

afterEach(cleanup);

const renderCluster = (questions: ReadonlyArray<OpenQuestion>) =>
  render(<OpenQuestionCluster questions={questions} sessionId={SESSION_ID} />);

describe('OpenQuestionCluster', () => {
  it('shows each open question as a line with Answer, and no answer box', () => {
    renderCluster([DB_QUESTION, CACHE_QUESTION]);

    screen.getByText('Use Postgres or SQLite?');
    screen.getByText('Redis or Memcached?');
    expect(screen.getAllByRole('button', { name: 'Answer' })).toHaveLength(2);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });

  it('sends Answer to the Overview tile of that question', () => {
    renderCluster([DB_QUESTION, CACHE_QUESTION]);

    fireEvent.click(screen.getAllByRole('button', { name: 'Answer' })[1]!);

    expect(navigate).toHaveBeenCalledWith({
      to: questionPlace({ sessionId: SESSION_ID, questionId: CACHE_QUESTION.id }),
    });
  });

  it('asks the tile of that exact question to scroll and take focus', () => {
    renderCluster([DB_QUESTION, CACHE_QUESTION]);

    fireEvent.click(screen.getAllByRole('button', { name: 'Answer' })[1]!);

    expect(useAppStore.getState().questionFocusTarget).toBe(CACHE_QUESTION.id);
  });

  it('marks a question an agent is answering and opens it instead of offering Answer', () => {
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
    renderCluster([DB_QUESTION, CACHE_QUESTION]);

    screen.getByText('Handed off');
    screen.getByRole('button', { name: 'Open question' });
    expect(screen.getAllByRole('button', { name: 'Answer' })).toHaveLength(1);
  });

  it('offers no Answer on an archived session, which has no tile to answer on', () => {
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
