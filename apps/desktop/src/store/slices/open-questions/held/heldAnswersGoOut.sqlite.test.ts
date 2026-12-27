// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
const shared = vi.hoisted(() => {
  const held: { db: Database | null } = { db: null };
  const dbOf = (): Database => {
    if (held.db === null) {
      throw new Error('no database yet');
    }
    return held.db;
  };
  const db: Database = {
    exec: async (sql) => dbOf().exec(sql),
    execute: async (sql, params) => dbOf().execute(sql, params),
    select: async <T>(sql: string, params?: ReadonlyArray<unknown>) =>
      dbOf().select<T>(sql, params),
    transaction: async (params) => dbOf().transaction(params),
  };
  return { held, db };
});
vi.mock('../../../../shared/lib/db', () => ({ tauriDatabase: shared.db }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getOpenQuestionById,
  insertAgent,
  insertOpenQuestion,
  insertSession,
  insertWorkspace,
  listUndeliveredAnswersForSessions,
  markOpenQuestionDismissed,
  markOpenQuestionsResolvedByText,
  moveAnswer,
  type Database,
} from '@goodboy/db';
import { makeMigratedTestDatabase } from '@goodboy/db/test-helpers';
import {
  brandId,
  type AgentId,
  type OpenQuestion,
  type OpenQuestionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { answerDraft } from '../../../../features/context/answerDraft';
import { stageInfoOf } from '../../session-view/stageInfoOf';
import type { SendTurnInput } from '../../turn/types';

const HARBORLINE = buildStoryWorkspace({
  id: brandId<WorkspaceId>({ value: 'ws-harborline' }),
  name: 'Harborline',
  slug: 'harborline',
});
const NORTHWIND = buildStoryWorkspace({
  id: brandId<WorkspaceId>({ value: 'ws-northwind' }),
  name: 'Northwind',
  slug: 'northwind',
});
const session = aSession({ workspaceId: HARBORLINE.id, goal: 'Round the export' });
const ASKER = brandId<AgentId>({ value: 'agent-asker' });
const OTHER = brandId<AgentId>({ value: 'agent-other' });
const Q1 = brandId<OpenQuestionId>({ value: 'question-one' });
const Q2 = brandId<OpenQuestionId>({ value: 'question-two' });
const HOLD = 5_000;

const CALLS = {
  workspaces_with_unread: [],
  workflows_for_session: [],
  budget_rule_list: [],
  budget_alerts_list: [],
  workflow_list: [],
  step_def_list: [],
  scratch_dir_remove: null,
  turn_cancel: null,
};

type Window = Readonly<{ store: StoryStore; draft: typeof answerDraft }>;

type Turn = Readonly<{ input: SendTurnInput; start: () => void }>;

let store: StoryStore;
let turns: Turn[] = [];
let started: string[] = [];
let told: string[] = [];

type HoldParams = Readonly<{ id: OpenQuestionId; text: string; window?: Window }>;

const main = (): Window => ({ store, draft: answerDraft });

const slowTurns = ({ store: target }: Pick<Window, 'store'>): void =>
  target.setState({
    sendTurn: (input: SendTurnInput) =>
      new Promise((resolve, reject) => {
        if (!target.getState().sessions.some(({ id }) => id === input.sessionId)) {
          reject(new Error(`session not found: ${input.sessionId}`));
          return;
        }
        turns.push({
          input,
          start: () => {
            started.push(input.content);
            input.onStarted?.();
            resolve({ blockedOverBudget: false });
          },
        });
      }),
  });

const startAll = async (): Promise<void> => {
  while (turns.length > 0) {
    turns.shift()?.start();
    await settle();
  }
};

const settle = async (): Promise<void> => {
  for (let round = 0; round < 60; round += 1) {
    await vi.advanceTimersByTimeAsync(0);
  }
};

const pass = async (ms: number): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};

const questionOf = ({ id, window = main() }: Omit<HoldParams, 'text'>): OpenQuestion => {
  const found = window.store.getState().sessionOpenQuestions[session.id]?.find((q) => q.id === id);
  if (found === undefined) {
    throw new Error(`${id} is not open`);
  }
  return found;
};

const hold = ({ id, text, window = main() }: HoldParams): boolean => {
  const question = questionOf({ id, window });
  window.draft.write({ questionId: id, text });
  return window.store.getState().holdAnswer({ sessionId: session.id, question });
};

const undeliveredIds = async (): Promise<ReadonlyArray<string>> =>
  (await listUndeliveredAnswersForSessions({ db: shared.db, sessionIds: [session.id] })).map(
    ({ id }) => id,
  );

const ask = async (id: OpenQuestionId, text: string): Promise<void> => {
  await insertOpenQuestion(shared.db, {
    id,
    sessionId: session.id,
    createdByAgentId: ASKER,
    text,
    suggestedAnswers: [],
  });
};

const saved = (id: OpenQuestionId) => getOpenQuestionById({ db: shared.db, id });

const timesStartedWith = (text: string): number =>
  started.filter((content) => content.includes(text)).length;

const attention = (target: StoryStore): string | null =>
  stageInfoOf(target.getState(), session).attention;

const boot = async ({ store: target }: Pick<Window, 'store'>): Promise<void> => {
  target.setState({
    workspaces: [HARBORLINE, NORTHWIND],
    currentWorkspaceId: HARBORLINE.id,
    sessions: [session],
    sessionPhaseRuns: {
      [session.id]: [
        buildStoryAgent({ id: ASKER, sessionId: session.id, name: 'Asker', status: 'completed' }),
      ],
    },
  });
  slowTurns({ store: target });
  target.setState({
    emitNotification: async ({ title }) => {
      told.push(title);
    },
  });
  await target.getState().loadSessionOpenQuestions(session.id);
  await target.getState().loadSessionAnsweredQuestions(session.id);
};

const secondWindow = async (): Promise<Window> => {
  vi.resetModules();
  const harness = await import('../../../storyHarness');
  const other = await harness.importStore();
  harness.stubStoryInvoke(CALLS);
  const { answerDraft: draft } = await import('../../../../features/context/answerDraft');
  await boot({ store: other });
  return { store: other, draft };
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useRealTimers();
  await resetStoryStore();
  localStorage.clear();
  turns = [];
  started = [];
  told = [];
  shared.held.db = await makeMigratedTestDatabase();
  for (const workspace of [HARBORLINE, NORTHWIND]) {
    await insertWorkspace({ db: shared.db, workspace });
  }
  await insertSession(shared.db, session);
  await insertAgent(
    shared.db,
    buildStoryAgent({ id: ASKER, sessionId: session.id, name: 'Asker', status: 'completed' }),
  );
  stubStoryInvoke(CALLS);
  await ask(Q1, 'Round each line, or the total?');
  await boot({ store });
  for (const id of [Q1, Q2]) {
    answerDraft.drop({ questionId: id });
  }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});

afterEach(async () => {
  turns.forEach((turn) => turn.start());
  vi.useRealTimers();
  await new Promise((resolve) => setTimeout(resolve, 0));
  vi.restoreAllMocks();
});

describe('an answer that waits for its group goes out once, however the rest closes', () => {
  const firstWaits = async (): Promise<void> => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    expect(turns).toHaveLength(0);
  };

  const agentRan = async (): Promise<void> => {
    vi.setSystemTime(Date.now() + 60_000);
    await shared.db.execute('UPDATE agents SET started_at = ?, last_finished_at = ? WHERE id = ?', [
      Date.now() - 30_000,
      Date.now(),
      ASKER,
    ]);
  };

  const dismissSecond = async (): Promise<void> => {
    await store.getState().dismissOpenQuestion(session.id, questionOf({ id: Q2 }));
    await pass(0);
  };

  const sendSecondAsMessage = (): Promise<boolean> =>
    store.getState().sendQuestionAsMessage({
      sessionId: session.id,
      question: questionOf({ id: Q2 }),
      text: 'Ask Robin',
    });

  const expectSentOnce = async (): Promise<void> => {
    await startAll();
    await pass(HOLD);
    await startAll();
    expect(timesStartedWith('Only the total')).toBe(1);
    expect((await saved(Q1))?.answerDeliveredAt).toBeDefined();
    expect(await undeliveredIds()).toEqual([]);
    await store.getState().followSessionOpenQuestions(session.id);
    await store.getState().loadSessionAnsweredQuestions(session.id);
    expect(attention(store)).not.toBe('open-question');
  };

  it('answered: both go in one turn', async () => {
    await firstWaits();
    hold({ id: Q2, text: 'January' });
    await pass(HOLD);

    expect(turns).toHaveLength(1);
    await expectSentOnce();
    expect(started[0]).toContain('January');
  });

  it('dismissed: it goes at once, and nothing says it is not sent meanwhile', async () => {
    await firstWaits();
    await dismissSecond();

    expect(turns).toHaveLength(1);
    await store.getState().loadUnsentAnswers();
    expect(attention(store)).toBeNull();
    await expectSentOnce();
  });

  it('dismissed and brought back: it is not sent a second time', async () => {
    await firstWaits();
    const second = questionOf({ id: Q2 });
    await dismissSecond();
    await store.getState().restoreDismissedOpenQuestion(session.id, second);
    await startAll();
    hold({ id: Q2, text: 'January' });
    await pass(HOLD);
    await startAll();

    expect(timesStartedWith('Only the total')).toBe(1);
    expect(timesStartedWith('January')).toBe(1);
  });

  it('sent as a message: the answer goes first, in the same turn', async () => {
    await firstWaits();
    const sending = sendSecondAsMessage();
    await pass(0);
    expect(turns).toHaveLength(1);
    turns.shift()?.start();
    await agentRan();
    expect(await sending).toBe(true);

    await expectSentOnce();
    expect(started).toHaveLength(1);
    expect(started[0]?.indexOf('Only the total')).toBeLessThan(
      started[0]?.indexOf('Ask Robin') ?? -1,
    );
  });

  it('sent as a message within the five seconds of the first: still one turn', async () => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    hold({ id: Q1, text: 'Only the total' });
    const sending = sendSecondAsMessage();
    await pass(0);
    expect(turns).toHaveLength(1);
    turns.shift()?.start();
    await sending;

    await expectSentOnce();
    expect(started).toHaveLength(1);
    expect(started[0]).toContain('Ask Robin');
  });

  it('a message that is refused leaves the answer waiting, and the next closing sends it', async () => {
    await firstWaits();
    const { sendTurn } = store.getState();
    store.setState({ sendTurn: async () => ({ blockedOverBudget: true }) });
    expect(await sendSecondAsMessage()).toBe(false);
    expect((await saved(Q1))?.answerClaim).toBeUndefined();
    expect((await saved(Q1))?.answerDeliveredAt).toBeUndefined();
    store.setState({ sendTurn });

    await dismissSecond();
    await expectSentOnce();
  });

  it('a message whose turn never starts leaves both where they are, and says so', async () => {
    await firstWaits();
    store.setState({ sendTurn: async () => ({ blockedOverBudget: false }) });

    expect(await sendSecondAsMessage()).toBe(false);

    expect((await saved(Q1))?.answerDeliveredAt).toBeUndefined();
    expect((await saved(Q1))?.answerClaim).toBeUndefined();
    expect((await saved(Q2))?.status).toBe('open');
    expect(told).toContain("The message didn't send");
  });

  it('a message that waits in the queue of its agent counts as sent', async () => {
    await firstWaits();
    store.setState({ sendTurn: async () => ({ blockedOverBudget: false, isLaneQueued: true }) });

    expect(await sendSecondAsMessage()).toBe(true);

    expect((await saved(Q1))?.answerDeliveredAt).toBeDefined();
    expect((await saved(Q2))?.status).toBe('dismissed');
  });

  it('a message to one agent leaves the answer of the other alone', async () => {
    const other = buildStoryAgent({
      id: OTHER,
      sessionId: session.id,
      name: 'Other',
      status: 'completed',
      ordinal: 1,
    });
    const third = brandId<OpenQuestionId>({ value: 'question-three' });
    const fourth = brandId<OpenQuestionId>({ value: 'question-four' });
    await insertAgent(shared.db, other);
    for (const id of [third, fourth]) {
      await insertOpenQuestion(shared.db, {
        id,
        sessionId: session.id,
        createdByAgentId: OTHER,
        text: `Of the other, ${id}`,
        suggestedAnswers: [],
      });
    }
    await firstWaits();
    hold({ id: third, text: 'Euro' });
    await pass(HOLD);
    void sendSecondAsMessage();
    await pass(0);
    await startAll();
    expect(timesStartedWith('Only the total')).toBe(1);
    expect(timesStartedWith('Euro')).toBe(0);

    await store.getState().dismissOpenQuestion(session.id, questionOf({ id: fourth }));
    await pass(0);
    await startAll();
    expect(timesStartedWith('Euro')).toBe(1);
    expect(timesStartedWith('Only the total')).toBe(1);
  });

  it('many reads after a closing start one turn, and the first read of a session none', async () => {
    await firstWaits();
    await markOpenQuestionDismissed(shared.db, Q2);
    const { loadSessionOpenQuestions: read } = store.getState();
    await Promise.all([read(session.id), read(session.id), read(session.id)]);
    await read(session.id);
    await pass(0);
    expect(turns).toHaveLength(1);

    turns = [];
    await shared.db.execute(
      'UPDATE open_questions SET answer_claimed_at = NULL, answer_claimed_by = NULL WHERE id = ?',
      [Q1],
    );
    store.setState({ sessionOpenQuestions: {} });
    await read(session.id);
    await pass(0);
    expect(turns).toHaveLength(0);
  });

  it('withdrawn by the agent itself: it goes when the turn has landed', async () => {
    await firstWaits();
    await agentRan();
    await markOpenQuestionsResolvedByText(shared.db, session.id, ['And from which month?']);
    await store.getState().loadSessionOpenQuestions(session.id);
    await pass(0);

    expect(turns).toHaveLength(1);
    await expectSentOnce();
  });

  it('decided by an agent: both go in one turn', async () => {
    const decider = buildStoryAgent({
      id: OTHER,
      sessionId: session.id,
      name: 'answer: And from which month?',
      status: 'running',
      ordinal: 1,
      sourceKind: 'open_question',
      sourceThreadId: Q2,
    });
    await insertAgent(shared.db, decider);
    await firstWaits();
    store.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [session.id]: [...(state.sessionPhaseRuns[session.id] ?? []), decider],
      },
    }));
    void store.getState().resolveQuestionDelegate({
      sessionId: session.id,
      agentId: OTHER,
      assistantText: '<<oq-answer>>January<</oq-answer>>',
    });
    await pass(0);

    expect(turns).toHaveLength(1);
    await expectSentOnce();
    expect(started[0]).toContain('January');
  });

  it('closed in another window: that window sends, and this one does not send too', async () => {
    await firstWaits();
    vi.useRealTimers();
    const other = await secondWindow();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    await other.store
      .getState()
      .dismissOpenQuestion(session.id, questionOf({ id: Q2, window: other }));
    await store.getState().followSessionOpenQuestions(session.id);
    await store.getState().loadSessionAnsweredQuestions(session.id);
    await pass(0);

    expect(turns).toHaveLength(1);
    await expectSentOnce();
  });

  it('closed right before the app went: the next start shows it, and Send again sends it', async () => {
    await firstWaits();
    await agentRan();
    await markOpenQuestionDismissed(shared.db, Q2);
    vi.useRealTimers();
    const next = await secondWindow();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    expect(attention(next.store)).toBe('open-question');
    const attemptId = next.store.getState().pendingOpenQuestionDeliveries[session.id]?.attemptId;
    void next.store
      .getState()
      .retryOpenQuestionDelivery({ sessionId: session.id, attemptId: attemptId ?? '' });
    await pass(0);
    expect(turns).toHaveLength(1);
    await expectSentOnce();
  });

  it('a window lost while it sends keeps the answer on screen, its agent having worked since', async () => {
    await firstWaits();
    await agentRan();
    await markOpenQuestionDismissed(shared.db, Q2);
    expect(await undeliveredIds()).toEqual([Q1]);
    const claim = { atMs: Date.now(), by: 'main:gone:1' };
    await moveAnswer({ db: shared.db, id: Q1, move: { to: 'claimed', claim, over: null } });

    expect(await undeliveredIds()).toEqual([Q1]);
  });

  it.each(['message', 'answer'])(
    'an old answer nobody counts is not taken along by a %s',
    async (way) => {
      const old = brandId<OpenQuestionId>({ value: 'question-old' });
      await ask(old, 'Which currency?');
      await ask(Q2, 'And from which month?');
      await shared.db.execute(
        "UPDATE open_questions SET status = 'answered', user_answer = 'Euro', answered_at = ? WHERE id = ?",
        [Date.now() - 90 * 86_400_000, old],
      );
      await shared.db.execute("UPDATE open_questions SET status = 'dismissed' WHERE id = ?", [Q1]);
      await agentRan();
      store.setState({ sessionOpenQuestions: {} });
      await store.getState().loadSessionOpenQuestions(session.id);
      await store.getState().loadSessionAnsweredQuestions(session.id);
      if (way === 'message') {
        void sendSecondAsMessage();
        await pass(0);
      } else {
        hold({ id: Q2, text: 'January' });
        await pass(HOLD);
      }

      expect(turns).toHaveLength(1);
      expect(turns[0]?.input.content).toContain(way === 'message' ? 'Ask Robin' : 'January');
      expect(turns[0]?.input.content).not.toContain('Euro');
    },
  );

  const markDone = (): Promise<unknown> =>
    shared.db.execute('UPDATE agents SET done_at = ? WHERE id = ?', [Date.now(), ASKER]);

  it.each(['message', 'answer'])(
    'goes along with the %s to its agent, marked done meanwhile',
    async (way) => {
      await firstWaits();
      await markDone();
      if (way === 'message') {
        void sendSecondAsMessage();
        await pass(0);
      } else {
        hold({ id: Q2, text: 'January' });
        await pass(HOLD);
      }

      expect(turns).toHaveLength(1);
      expect(turns[0]?.input.content).toContain(way === 'message' ? 'Ask Robin' : 'January');
      await expectSentOnce();
    },
  );

  it('stays when its agent is marked done and nobody writes to it again', async () => {
    await firstWaits();
    await markDone();
    await dismissSecond();

    expect(turns).toHaveLength(0);
  });

  it('an answer just given to an agent marked done still goes', async () => {
    await shared.db.execute('UPDATE agents SET done_at = ? WHERE id = ?', [Date.now(), ASKER]);
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    await startAll();

    expect(timesStartedWith('Only the total')).toBe(1);
  });

  it('stays where it is while a third question is open, a message included', async () => {
    const third = brandId<OpenQuestionId>({ value: 'question-three' });
    await ask(third, 'And in which currency?');
    await firstWaits();
    const sending = sendSecondAsMessage();
    await pass(0);
    turns.shift()?.start();
    await sending;
    await pass(0);

    expect(timesStartedWith('Ask Robin')).toBe(1);
    expect(timesStartedWith('Only the total')).toBe(0);
    await store.getState().dismissOpenQuestion(session.id, questionOf({ id: third }));
    await pass(0);
    await expectSentOnce();
  });

  it('says so when the agent does not start, and keeps it', async () => {
    await firstWaits();
    store.setState({ sendTurn: async () => Promise.reject(new Error('every account is full')) });
    await dismissSecond();

    expect(attention(store)).toBe('open-question');
    expect(told).toContain("Your answer is saved, but the agent didn't get it");
    expect((await saved(Q1))?.answerError).toBe('every account is full');
  });

  it('does not start again an agent that was called off', async () => {
    await firstWaits();
    await shared.db.execute(
      "UPDATE agents SET status = 'skipped', last_finished_at = ? WHERE id = ?",
      [Date.now() + 1, ASKER],
    );
    await dismissSecond();

    expect(turns).toHaveLength(0);
    expect(attention(store)).toBeNull();
  });
});
