// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

type Row = {
  readonly id: string;
  readonly text: string;
  readonly askerId: string;
  status: 'open' | 'answered';
  userAnswer: string | null;
  isDelivered: boolean;
};

const { rows, reopenUndeliveredAnswer, markOpenQuestionAnswersDelivered, listOpenQuestions } =
  vi.hoisted(() => {
    const rows: Row[] = [];
    return {
      rows,
      reopenUndeliveredAnswer: vi.fn(async ({ id }: { readonly id: string }) => {
        const row = rows.find((candidate) => candidate.id === id);
        if (row === undefined || row.status !== 'answered' || row.isDelivered) {
          return false;
        }
        row.status = 'open';
        row.userAnswer = null;
        return true;
      }),
      markOpenQuestionAnswersDelivered: vi.fn(
        async ({ ids }: { readonly ids: ReadonlyArray<string> }) => {
          for (const row of rows.filter((candidate) => ids.includes(candidate.id))) {
            row.isDelivered = row.status === 'answered';
          }
        },
      ),
      listOpenQuestions: vi.fn(async (_db: unknown, _sessionId: string, status: string) =>
        rows
          .filter((row) => row.status === status)
          .map((row) => ({
            id: row.id,
            sessionId: 'session-harborline',
            createdByAgentId: row.askerId,
            text: row.text,
            suggestedAnswers: [],
            isBlocking: false,
            userAnswer: row.userAnswer,
            status: row.status,
            createdAt: '2026-10-30T08:00:00.000Z',
            ...(row.isDelivered && { answerDeliveredAt: '2026-10-30T09:00:00.000Z' }),
          })),
      ),
    };
  });

vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    reopenUndeliveredAnswer,
    markOpenQuestionAnswersDelivered,
    moveAnswer: vi.fn(async ({ id, move }: { id: string; move: { to: string } }) => {
      const row = rows.find((candidate) => candidate.id === id);
      return row?.status === 'answered' && !row.isDelivered && move.to === 'claimed';
    }),
    listOpenQuestionsForSession: listOpenQuestions,
    listUndeliveredAnswersOfAgent: vi.fn(async ({ agentId }: { agentId: string | null }) =>
      (await listOpenQuestions(null, 'session-harborline', 'answered')).filter(
        ({ id, createdByAgentId }) =>
          createdByAgentId === agentId && rows.some((row) => row.id === id && !row.isDelivered),
      ),
    ),
  }),
);
vi.mock('@goodboy/core/context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@goodboy/core/context')>()),
  addQuestionsToSlot: vi.fn(async () => false),
}));

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type OpenQuestionId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { sendAnswersToSettledAgents } from './sendAnswersToSettledAgents';

type State = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const FIRST = brandId<OpenQuestionId>({ value: 'oq-1' });
const SECOND = brandId<OpenQuestionId>({ value: 'oq-2' });
const SCOUT = brandId<AgentId>({ value: 'agent-scout' });
const PLANNER = brandId<AgentId>({ value: 'agent-planner' });

let useAppStore: StoryStore;
let sendTurn: ReturnType<typeof vi.fn<State['sendTurn']>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const answered = (id: string, askerId: string, isDelivered = false): Row => ({
  id,
  text: `Question ${id}?`,
  askerId,
  status: 'answered',
  userAnswer: 'SQLite',
  isDelivered,
});

const seed = async (seeded: ReadonlyArray<Row>) => {
  rows.splice(0, rows.length, ...seeded.map((row) => ({ ...row })));
  await useAppStore.getState().loadSessionOpenQuestions(SESSION_ID);
  await useAppStore.getState().loadSessionAnsweredQuestions(SESSION_ID);
};

const openIds = () =>
  (useAppStore.getState().sessionOpenQuestions[SESSION_ID] ?? []).map((question) => question.id);

const answeredIds = () =>
  (useAppStore.getState().sessionAnsweredQuestions[SESSION_ID] ?? []).map(
    (question) => question.id,
  );

beforeEach(async () => {
  await resetStoryStore();
  sendTurn = vi.fn<State['sendTurn']>(async ({ onStarted }) => {
    onStarted?.();
    return { blockedOverBudget: false };
  });
  useAppStore.setState({ sendTurn });
});

describe('taking an answer back', () => {
  it('reopens an answer the agent has not started on', async () => {
    await seed([answered('oq-1', SCOUT)]);

    const result = await useAppStore
      .getState()
      .takeAnswerBack({ sessionId: SESSION_ID, questionIds: [FIRST] });

    expect(result).toBe('reopened');
    expect(openIds()).toEqual([FIRST]);
    expect(answeredIds()).toEqual([]);
  });

  it('refuses on the exact race, when the agent started after the page last looked', async () => {
    await seed([answered('oq-1', SCOUT)]);
    rows[0]!.isDelivered = true;

    const result = await useAppStore
      .getState()
      .takeAnswerBack({ sessionId: SESSION_ID, questionIds: [FIRST] });

    expect(result).toBe('refused');
    expect(rows[0]?.status).toBe('answered');
  });

  it('refuses an answer the agent already took, and leaves it in the thread', async () => {
    await seed([answered('oq-1', SCOUT, true)]);

    const result = await useAppStore
      .getState()
      .takeAnswerBack({ sessionId: SESSION_ID, questionIds: [FIRST] });

    expect(result).toBe('refused');
    expect(openIds()).toEqual([]);
    expect(answeredIds()).toEqual([FIRST]);
  });

  it('does not send an answer taken back while another agent was being served', async () => {
    await seed([answered('oq-1', SCOUT), answered('oq-2', PLANNER)]);
    sendTurn.mockImplementationOnce(async ({ onStarted }) => {
      await useAppStore.getState().takeAnswerBack({ sessionId: SESSION_ID, questionIds: [SECOND] });
      onStarted?.();
      return { blockedOverBudget: false };
    });

    await sendAnswersToSettledAgents({
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      askingAgentIds: new Set([SCOUT, PLANNER]),
    });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(rows.find((row) => row.id === SECOND)?.status).toBe('open');
  });

  it('holds the other answers of an agent whose question was taken back mid send', async () => {
    await seed([answered('oq-1', SCOUT), answered('oq-2', PLANNER), answered('oq-3', PLANNER)]);
    sendTurn.mockImplementationOnce(async ({ onStarted }) => {
      await useAppStore.getState().takeAnswerBack({ sessionId: SESSION_ID, questionIds: [SECOND] });
      onStarted?.();
      return { blockedOverBudget: false };
    });

    await sendAnswersToSettledAgents({
      get: useAppStore.getState,
      sessionId: SESSION_ID,
      askingAgentIds: new Set([SCOUT, PLANNER]),
    });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(rows.find((row) => row.id === 'oq-3')?.isDelivered).toBe(false);
    expect(openIds()).toEqual([SECOND]);
  });
});
