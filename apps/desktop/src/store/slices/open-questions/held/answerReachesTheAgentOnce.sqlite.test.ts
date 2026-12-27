// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
const shared = vi.hoisted(() => {
  const held: {
    db: Database | null;
    faults: RegExp[];
    gate: RegExp | null;
    wait: Promise<void> | null;
  } = { db: null, faults: [], gate: null, wait: null };
  const dbOf = (): Database => {
    if (held.db === null) {
      throw new Error('no database yet');
    }
    return held.db;
  };
  const failOn = (sql: string): void => {
    const index = held.faults.findIndex((fault) => fault.test(sql));
    if (index >= 0) {
      held.faults.splice(index, 1);
      throw new Error('database is locked');
    }
  };
  const db: Database = {
    exec: async (sql) => dbOf().exec(sql),
    execute: async (sql, params) => {
      failOn(sql);
      if (held.gate !== null && held.wait !== null && held.gate.test(sql)) {
        held.gate = null;
        await held.wait;
      }
      return dbOf().execute(sql, params);
    },
    select: async <T>(sql: string, params?: ReadonlyArray<unknown>) => {
      failOn(sql);
      return dbOf().select<T>(sql, params);
    },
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
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { answerDraft } from '../../../../features/context/answerDraft';
import { stageInfoOf } from '../../session-view/stageInfoOf';
import type { SendTurnInput } from '../../turn/types';
import { writtenAnswers } from './writtenAnswers';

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
const RUN = brandId<ProviderRunId>({ value: 'run-asker' });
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

const notices = (target: StoryStore): string =>
  target
    .getState()
    .undoNotices.map(({ toast }) => `${toast.title ?? ''} ${toast.message}`)
    .join('\n');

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
  shared.held.faults = [];
  shared.held.gate = null;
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

describe('the five seconds', () => {
  it('Undo at 4.99 s sends nothing', async () => {
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD - 10);
    expect(await store.getState().undoLastOperation({})).toBe(true);
    await pass(HOLD);
    expect(turns).toHaveLength(0);
    expect((await saved(Q1))?.status).toBe('open');
  });

  it('Undo at 5.01 s never says yes while the agent goes on with the answer', async () => {
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD + 10);
    expect(turns).toHaveLength(1);

    const isUndone = await store.getState().undoLastOperation({});
    await startAll();

    expect({ isUndone, started: timesStartedWith('Only the total') }).not.toEqual({
      isUndone: true,
      started: 1,
    });
  });

  it('gives the agent one answer when the person answers again after that Undo', async () => {
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD + 10);
    if (await store.getState().undoLastOperation({})) {
      hold({ id: Q1, text: 'Each line' });
      await pass(HOLD);
    }
    await startAll();
    expect(started).toHaveLength(1);
  });

  it('a double press is one answer', async () => {
    expect(hold({ id: Q1, text: 'Only the total' })).toBe(true);
    expect(hold({ id: Q1, text: 'Only the total' })).toBe(false);
    await pass(HOLD);
    await startAll();
    expect(started).toHaveLength(1);
  });

  it('two answers in a row, then leaving at once, reach the agent one time each', async () => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    hold({ id: Q1, text: 'Only the total' });
    hold({ id: Q2, text: 'January' });
    void store.getState().settleHeldAnswers();
    await pass(0);
    await startAll();
    expect(timesStartedWith('Only the total')).toBe(1);
    expect(timesStartedWith('January')).toBe(1);
  });
});

describe('an answer that meets another writer', () => {
  it('a batch says which answer was not taken', async () => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    await shared.db.execute(
      `UPDATE open_questions SET status = 'answered', user_answer = 'Each line' WHERE id = ?`,
      [Q1],
    );
    const persisted: string[] = [];
    let failure: unknown = null;
    void store
      .getState()
      .answerOpenQuestions(
        session.id,
        [
          { id: Q1, text: 'Round each line, or the total?', answer: 'Only the total' },
          { id: Q2, text: 'And from which month?', answer: 'January' },
        ],
        ASKER,
        ({ questionIds }) => persisted.push(...questionIds),
      )
      .catch((error: unknown) => {
        failure = error;
      });
    await pass(0);
    await startAll();
    const isSaid = failure !== null || notices(store) !== '' || !persisted.includes(Q1);
    expect((await saved(Q1))?.userAnswer).toBe('Each line');
    expect(isSaid).toBe(true);
  });

  it('two windows that answer at the same moment: one is sent, the other is told', async () => {
    vi.useRealTimers();
    const other = await secondWindow();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    hold({ id: Q1, text: 'Only the total' });
    hold({ id: Q1, text: 'Each line', window: other });
    await pass(HOLD);
    await startAll();
    expect(started).toHaveLength(1);
    expect(`${notices(store)}${notices(other.store)}`).toContain("Your answer wasn't sent");
  });

  it('two windows that answer two questions of one agent send each answer once', async () => {
    vi.useRealTimers();
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    const other = await secondWindow();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    hold({ id: Q1, text: 'Only the total' });
    hold({ id: Q2, text: 'January', window: other });
    await pass(HOLD);
    await startAll();
    expect(timesStartedWith('Only the total')).toBe(1);
    expect(timesStartedWith('January')).toBe(1);
  });
});

describe('a hiccup of the database', () => {
  it('after the answer is saved can be repaired by sending it again', async () => {
    hold({ id: Q1, text: 'Only the total' });
    shared.held.faults = [/context_slots/];
    await pass(HOLD);
    expect(shared.held.faults).toEqual([]);
    await startAll();
    if (started.length === 0) {
      answerDraft.write({ questionId: Q1, text: 'Only the total' });
      store.getState().holdAnswer({ sessionId: session.id, question: questionOf({ id: Q1 }) });
      await pass(HOLD);
      await startAll();
    }
    expect(started).toHaveLength(1);
  });

  it('a full local storage still sends the answer', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    await startAll();
    expect(started).toHaveLength(1);
  });
});

describe('leaving in the five seconds', () => {
  const calls = (target: StoryStore): string | null => attention(target);

  it('closing the window: the agent gets the answer after the restart, or the person is told', async () => {
    hold({ id: Q1, text: 'Only the total' });
    await Promise.all([store.getState().settleHeldAnswers(), pass(0)]);
    const closedWith = turns;
    turns = [];
    vi.useRealTimers();
    const next = await secondWindow();
    await Promise.race([
      next.store.getState().sendWrittenAnswers(),
      new Promise((resolve) => setTimeout(resolve, 300)),
    ]);
    expect((await saved(Q1))?.answerDeliveredAt).toBeUndefined();
    const isTold = calls(next.store) !== null || notices(next.store) !== '' || told.length > 0;
    expect(turns.length > 0 || isTold).toBe(true);
    closedWith.forEach((turn) => turn.start());
  });

  it('a second window that crashed: a quick restart sends its answer, not the one after', async () => {
    hold({ id: Q1, text: 'Only the total' });
    const [entry] = store.getState().heldAnswers;
    if (entry === undefined) {
      throw new Error('nothing is held');
    }
    writtenAnswers.write({ entry, windowLabel: 'workspace-2' });
    vi.setSystemTime(Date.now() + 8_000);
    store.setState({ heldAnswers: [] });
    await vi.runOnlyPendingTimersAsync();
    void store.getState().sendWrittenAnswers();
    await pass(60_000);
    await startAll();
    expect(started).toHaveLength(1);
  });

  it('changing the workspace: the agent goes on, or the question still waits there', async () => {
    store.setState({
      sendTurn: async (input: SendTurnInput) => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        if (!store.getState().sessions.some(({ id }) => id === input.sessionId)) {
          throw new Error(`session not found: ${input.sessionId}`);
        }
        started.push(input.content);
        input.onStarted?.();
        return { blockedOverBudget: false };
      },
    });
    hold({ id: Q1, text: 'Only the total' });
    void store.getState().setCurrentWorkspace({ id: NORTHWIND.id });
    await pass(3_000);
    expect(store.getState().currentWorkspaceId).toBe(NORTHWIND.id);
    void store.getState().setCurrentWorkspace({ id: HARBORLINE.id });
    await pass(3_000);
    expect(store.getState().sessions.map(({ id }) => id)).toEqual([session.id]);
    expect({ started: started.length, calls: calls(store), told }).not.toEqual({
      started: 0,
      calls: null,
      told: [],
    });
  });

  it('changing the workspace asks first, as it does for an agent at work', async () => {
    hold({ id: Q1, text: 'Only the total' });
    const outcome = store.getState().openWorkspace({ id: NORTHWIND.id, title: 'Northwind' });
    await pass(3_000);
    expect(await outcome).toMatchObject({ kind: 'needs-confirm' });
  });

  it('changing the workspace never stops the agent that just got the answer', async () => {
    const stopped: unknown[] = [];
    let endTurn = (): void => undefined;
    const turnEnds = new Promise<void>((resolve) => {
      endTurn = resolve;
    });
    stubStoryInvoke({ ...CALLS, turn_cancel: (args: unknown) => void stopped.push(args) });
    storySpies.listLiveRunIds.mockResolvedValue(new Set());
    store.setState({
      sendTurn: async (input: SendTurnInput) => {
        started.push(input.content);
        input.onStarted?.();
        store.setState((state) => ({
          agentTurnState: {
            ...state.agentTurnState,
            [ASKER]: {
              kind: 'running',
              runId: RUN,
              startedAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
            },
          },
        }));
        await turnEnds;
        return { blockedOverBudget: false };
      },
    });
    hold({ id: Q1, text: 'Only the total' });
    void store.getState().openWorkspace({ id: NORTHWIND.id, title: 'Northwind' });
    await pass(3_000);
    expect({ started: started.length, stopped }).toEqual({ started: 1, stopped: [] });
    endTurn();
    await pass(0);
  });

  it('a deleted session starts no agent', async () => {
    hold({ id: Q1, text: 'Only the total' });
    void store
      .getState()
      .deleteTask(session.id)
      .catch((error: unknown) => console.error('delete', error));
    await pass(1_000);
    expect(store.getState().sessions).toEqual([]);
    await pass(HOLD);
    expect(turns).toHaveLength(0);
    expect(told).toEqual([]);
  });

  it('an archived session starts no agent', async () => {
    hold({ id: Q1, text: 'Only the total' });
    void store.getState().archiveTask(session.id);
    await pass(1_000);
    expect(store.getState().sessions).toEqual([]);
    await pass(HOLD);
    expect(turns).toHaveLength(0);
  });

  it('a disconnected workspace starts no agent', async () => {
    hold({ id: Q1, text: 'Only the total' });
    void store.getState().disconnectWorkspace(HARBORLINE.id);
    await pass(1_000);
    expect(store.getState().sessions).toEqual([]);
    await pass(HOLD);
    expect(turns).toHaveLength(0);
  });
});

describe('an answer that is saved and not delivered', () => {
  const save = async (): Promise<void> => {
    await shared.db.execute(
      `UPDATE open_questions SET status = 'answered', user_answer = 'Only the total',
         answered_at = ? WHERE id = ?`,
      [Date.now(), Q1],
    );
  };

  const flag = async (target: StoryStore): Promise<void> => {
    target.setState({ sessionOpenQuestions: {} });
    await target.getState().loadSessionOpenQuestions(session.id);
    await target.getState().loadSessionAnsweredQuestions(session.id);
  };

  const sendAgain = (target: StoryStore): void => {
    const pending = target.getState().pendingOpenQuestionDeliveries[session.id];
    if (pending === undefined) {
      throw new Error('nothing waits to be sent again');
    }
    void target
      .getState()
      .retryOpenQuestionDelivery({ sessionId: session.id, attemptId: pending.attemptId });
  };

  it('Send again pressed twice in one window starts one turn', async () => {
    await save();
    await flag(store);
    sendAgain(store);
    await pass(300);
    sendAgain(store);
    await pass(300);
    await startAll();
    expect(started).toHaveLength(1);
  });

  it('Send again pressed in two windows starts one turn', async () => {
    vi.useRealTimers();
    await save();
    const other = await secondWindow();
    await flag(store);
    await flag(other.store);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    sendAgain(store);
    await pass(300);
    sendAgain(other.store);
    await pass(300);
    await startAll();
    expect(started).toHaveLength(1);
  });

  it('two windows that find the answer of a window that is gone start one turn', async () => {
    vi.useRealTimers();
    const other = await secondWindow();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    hold({ id: Q1, text: 'Only the total' });
    const [entry] = store.getState().heldAnswers;
    if (entry === undefined) {
      throw new Error('nothing is held');
    }
    store.setState({ heldAnswers: [] });
    await vi.runOnlyPendingTimersAsync();
    writtenAnswers.write({ entry, windowLabel: 'win-gone' });
    void store.getState().sendWrittenAnswers();
    await pass(200);
    void other.store.getState().sendWrittenAnswers();
    await pass(2_900);
    await pass(400);
    await startAll();
    expect(started).toHaveLength(1);
  });

  it('a second window stops asking once the first one sent it', async () => {
    vi.useRealTimers();
    await save();
    const other = await secondWindow();
    await flag(store);
    await flag(other.store);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    sendAgain(store);
    await pass(300);
    await startAll();
    expect((await saved(Q1))?.answerDeliveredAt).toBeDefined();
    await flag(other.store);
    expect(attention(other.store)).toBeNull();
  });

  it('opening the session does not bring back an answer its agent went past', async () => {
    await save();
    await shared.db.execute('UPDATE agents SET last_finished_at = ? WHERE id = ?', [
      Date.now() + 60_000,
      ASKER,
    ]);
    expect(await undeliveredIds()).toEqual([]);
    await flag(store);
    expect(attention(store)).toBeNull();
  });

  it('does not wait on an agent the person marked done', async () => {
    await save();
    await shared.db.execute('UPDATE agents SET done_at = ? WHERE id = ?', [
      Date.now() + 60_000,
      ASKER,
    ]);
    expect(await undeliveredIds()).toEqual([]);
  });

  it('does not wait when the agent went on after it and was stopped', async () => {
    await save();
    await shared.db.execute(
      `UPDATE agents SET status = 'stopped', started_at = ?, stopped_at = ? WHERE id = ?`,
      [Date.now() + 60_000, Date.now() + 90_000, ASKER],
    );
    expect(await undeliveredIds()).toEqual([]);
  });

  it('does not wait when another agent of the session went on', async () => {
    await save();
    await insertAgent(
      shared.db,
      buildStoryAgent({
        id: brandId<AgentId>({ value: 'agent-next' }),
        sessionId: session.id,
        name: 'Next',
        status: 'completed',
      }),
    );
    await shared.db.execute(
      `UPDATE agents SET started_at = ?, last_finished_at = ? WHERE id = 'agent-next'`,
      [Date.now() + 60_000, Date.now() + 90_000],
    );
    expect(await undeliveredIds()).toEqual([]);
  });

  it('Undo of an answer that did not go out leaves one request, the question', async () => {
    const real = store.getState().sendTurn;
    store.setState({ sendTurn: async () => Promise.reject(new Error('no account')) });
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    store.setState({ sendTurn: real });
    expect(attention(store)).toBe('open-question');
    expect(await store.getState().undoLastOperation({})).toBe(true);
    expect(stageInfoOf(store.getState(), session).openQuestionCount).toBe(1);
  });

  const askFromAnother = async (): Promise<void> => {
    const other = buildStoryAgent({
      id: OTHER,
      sessionId: session.id,
      name: 'Other',
      status: 'completed',
    });
    await insertAgent(shared.db, other);
    await insertOpenQuestion(shared.db, {
      id: Q2,
      sessionId: session.id,
      createdByAgentId: OTHER,
      text: 'And from which month?',
      suggestedAnswers: [],
    });
    store.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [session.id]: [...(state.sessionPhaseRuns[session.id] ?? []), other],
      },
    }));
    await store.getState().loadSessionOpenQuestions(session.id);
  };

  const refuseTurns = (): void =>
    store.setState({ sendTurn: async () => Promise.reject(new Error('every account is full')) });

  it('two agents of a session that got nothing both wait, one after the other', async () => {
    await askFromAnother();
    const real = store.getState().sendTurn;
    refuseTurns();
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    hold({ id: Q2, text: 'January' });
    await pass(HOLD);
    expect(await undeliveredIds()).toEqual([Q1, Q2]);
    store.setState({ sendTurn: real });

    for (let press = 0; press < 2 && attention(store) !== null; press += 1) {
      sendAgain(store);
      await pass(0);
      await startAll();
    }

    expect(await undeliveredIds()).toEqual([]);
  });

  it('Send again works while another agent of the session is at work on its answer', async () => {
    await askFromAnother();
    const real = store.getState().sendTurn;
    let end = (): void => undefined;
    const turnEnds = new Promise<void>((resolve) => {
      end = resolve;
    });
    store.setState({
      sendTurn: async (input: SendTurnInput) => {
        input.onStarted?.();
        await turnEnds;
        return { blockedOverBudget: false };
      },
    });
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    refuseTurns();
    hold({ id: Q2, text: 'January' });
    await pass(HOLD);
    store.setState({ sendTurn: real });
    expect(attention(store)).toBe('open-question');

    sendAgain(store);
    await pass(0);
    await startAll();
    const sent = timesStartedWith('January');
    end();
    await pass(0);

    expect(sent).toBe(1);
  });

  const otherAgentStarts = async (): Promise<void> => {
    await insertAgent(
      shared.db,
      buildStoryAgent({
        id: OTHER,
        sessionId: session.id,
        name: 'Other',
        status: 'running',
      }),
    );
    await shared.db.execute('UPDATE agents SET started_at = ? WHERE id = ?', [
      Date.now() + 30_000,
      OTHER,
    ]);
  };

  it('two agents answered right before leaving get one turn each', async () => {
    await askFromAnother();
    hold({ id: Q1, text: 'Only the total' });
    hold({ id: Q2, text: 'January' });
    void store.getState().settleHeldAnswers();
    await pass(0);
    await startAll();
    expect(timesStartedWith('Only the total')).toBe(1);
    expect(timesStartedWith('January')).toBe(1);
  });

  it('an answer that waited for its group is shown when the rest is dismissed', async () => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    expect(turns).toHaveLength(0);
    expect((await saved(Q1))?.answerClaim).toBeUndefined();
    await markOpenQuestionDismissed(shared.db, Q2);
    expect(await undeliveredIds()).toEqual([Q1]);
  });

  it('the same, while another agent of the session started in between', async () => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    await otherAgentStarts();
    await markOpenQuestionDismissed(shared.db, Q2);
    expect(await undeliveredIds()).toEqual([Q1]);
  });

  it('two answers of a group saved close together both go out, or the one left is shown', async () => {
    await ask(Q2, 'And from which month?');
    await store.getState().loadSessionOpenQuestions(session.id);
    let open = (): void => undefined;
    shared.held.wait = new Promise<void>((resolve) => {
      open = resolve;
    });
    shared.held.gate = /SET answer_waited_at = \?, answer_claimed_at = NULL/;
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    hold({ id: Q2, text: 'January' });
    await pass(HOLD);
    open();
    await pass(0);
    await shared.db.execute('UPDATE agents SET started_at = ? WHERE id = ?', [
      Date.now() + 1,
      ASKER,
    ]);
    await startAll();
    const isOut = timesStartedWith('Only the total') === 1;
    expect(isOut || (await undeliveredIds()).includes(Q1)).toBe(true);
  });

  it('a window lost during Send again leaves the answer on screen', async () => {
    await save();
    const answeredAt = Date.now();
    const first = { atMs: answeredAt, by: 'main:launch-1:1' };
    await moveAnswer({ db: shared.db, id: Q1, move: { to: 'claimed', claim: first, over: null } });
    await shared.db.execute(
      `UPDATE agents SET status = 'failed', started_at = ?, last_finished_at = ? WHERE id = ?`,
      [answeredAt + 100, answeredAt + 200, ASKER],
    );
    vi.setSystemTime(answeredAt + 300);
    await moveAnswer({
      db: shared.db,
      id: Q1,
      move: { to: 'not-sent', claim: first, error: 'every account is full' },
    });
    expect(await undeliveredIds()).toEqual([Q1]);
    const second = { atMs: answeredAt + 60_000, by: 'main:launch-1:2' };
    await moveAnswer({ db: shared.db, id: Q1, move: { to: 'claimed', claim: second, over: null } });
    expect(await undeliveredIds()).toEqual([Q1]);
  });

  it('a dismissal that comes late does not take an answer away', async () => {
    await save();
    await markOpenQuestionDismissed(shared.db, Q1);
    expect((await saved(Q1))?.status).toBe('answered');
  });
});

describe('an answer saved before', () => {
  const save = async (claim: Readonly<{ atMs: number; by: string }> | null): Promise<void> => {
    await shared.db.execute(
      `UPDATE open_questions SET status = 'answered', user_answer = 'Only the total',
         answered_at = ?, answer_claimed_at = ?, answer_claimed_by = ? WHERE id = ?`,
      [Date.now(), claim?.atMs ?? null, claim?.by ?? null, Q1],
    );
    store.setState({ sessionOpenQuestions: {} });
    await store.getState().loadSessionOpenQuestions(session.id);
    await store.getState().loadSessionAnsweredQuestions(session.id);
  };

  const sendAgain = async (): Promise<void> => {
    const pending = store.getState().pendingOpenQuestionDeliveries[session.id];
    if (pending === undefined) {
      throw new Error('nothing waits to be sent again');
    }
    void store
      .getState()
      .retryOpenQuestionDelivery({ sessionId: session.id, attemptId: pending.attemptId });
    await pass(0);
    await startAll();
  };

  it('by an older version, with no claim, still waits and can be sent again', async () => {
    await save(null);

    expect(attention(store)).toBe('open-question');
    await sendAgain();

    expect(started).toHaveLength(1);
    expect((await saved(Q1))?.answerDeliveredAt).toBeDefined();
    expect(attention(store)).toBeNull();
  });

  it('and claimed by a window that is gone waits too, and is sent one time', async () => {
    store.setState({ isPresenceKnown: true });
    await save({ atMs: Date.now() - 10_000, by: 'win-gone:launch-1' });

    expect(attention(store)).toBe('open-question');
    await sendAgain();

    expect(started).toHaveLength(1);
  });

  it('and claimed by a window that is open is left to it', async () => {
    store.setState({ isPresenceKnown: true, windowPresence: { 'win-open': HARBORLINE.id } });
    await save({ atMs: Date.now() - 10_000, by: 'win-open:launch-1' });

    expect(attention(store)).toBeNull();
  });

  it('and claimed by a window not known yet is not called lost at the start', async () => {
    store.setState({ isPresenceKnown: false });
    await save({ atMs: Date.now() - 10_000, by: 'win-later:launch-1' });

    expect(attention(store)).toBeNull();
    store.setState({ isPresenceKnown: true });
    await store.getState().loadUnsentAnswers();
    expect(attention(store)).toBe('open-question');
  });

  it('keeps its reason, for every window and after a restart', async () => {
    store.setState({ sendTurn: async () => Promise.reject(new Error('every account is full')) });
    hold({ id: Q1, text: 'Only the total' });
    await pass(HOLD);
    vi.useRealTimers();

    const other = await secondWindow();

    expect(other.store.getState().pendingOpenQuestionDeliveries[session.id]?.error).toBe(
      'every account is full',
    );
  });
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
