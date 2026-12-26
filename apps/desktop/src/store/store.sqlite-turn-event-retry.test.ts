import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertAgent, purgeAgentForDelete, purgeSessionForDelete } from '@goodboy/db';
import type { TurnEvent } from '@goodboy/types';
import { nextAgentId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  type StoryStore,
} from './storyHarness';
import { turnEventsSaved } from './slices/transcripts/queue';
import { seedStoredTurns, type SeededTurns } from '../test/seedStoredTurns';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());

const ALL_RETRIES_MS = 5000;
const LOSS_TITLE = "Couldn't save part of the chat";
const REFUSED = 'refused by the table';

type LabelParams = {
  readonly label: string;
};

type AppendParams = {
  readonly labels: ReadonlyArray<string>;
};

type FailParams = {
  readonly times: number;
  readonly isWritten?: boolean;
  readonly match?: RegExp;
};

type LossRow = {
  readonly title: string;
  readonly body: string;
  readonly session_id: string;
};

let useAppStore: StoryStore;
let seeded: SeededTurns;

const textEvent = ({ label }: LabelParams): TurnEvent => ({
  kind: 'assistant_text',
  runId: seeded.runId,
  delta: label,
  at: STORY_NOW,
});

const append = ({ labels }: AppendParams): void => {
  for (const label of labels) {
    useAppStore.getState().appendTurnEvent(seeded.agentId, seeded.sessionId, textEvent({ label }));
  }
};

const failWrites = ({
  times,
  isWritten = false,
  match = /INSERT INTO turn_events/,
}: FailParams): { readonly attempts: () => number } => {
  const db = storySqlite();
  const execute = db.execute.bind(db);
  let attempts = 0;
  vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
    if (!match.test(sql)) {
      return execute(sql, params);
    }
    attempts += 1;
    if (attempts > times) {
      return execute(sql, params);
    }
    if (isWritten) {
      await execute(sql, params);
    }
    throw new Error('database is locked');
  });
  return { attempts: () => attempts };
};

const refuseRows = async (): Promise<void> => {
  await storySqlite().exec(
    `CREATE TRIGGER refuse_poison BEFORE INSERT ON turn_events
     WHEN json_extract(NEW.payload, '$.delta') LIKE 'poison%'
     BEGIN SELECT RAISE(ABORT, '${REFUSED}'); END`,
  );
};

const storedLabels = async (): Promise<ReadonlyArray<string>> => {
  const rows = await rowsOf<{ readonly delta: string }>({
    sql: `SELECT json_extract(payload, '$.delta') AS delta FROM turn_events
          WHERE agent_id = ? ORDER BY created_at ASC, rowid ASC`,
    params: [seeded.agentId],
  });
  return rows.map((row) => row.delta);
};

const lossRows = async (): Promise<ReadonlyArray<LossRow>> =>
  rowsOf<LossRow>({
    sql: 'SELECT title, body, session_id FROM notifications WHERE title = ?',
    params: [LOSS_TITLE],
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  seeded = await seedStoredTurns({ rowCount: 0 });
  vi.useFakeTimers();
});

afterEach(async () => {
  await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('saving turn events when a write fails', () => {
  it('saves every event in order when the first write fails and the next one works', async () => {
    failWrites({ times: 1 });

    append({ labels: ['one', 'two', 'three'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await storedLabels()).toEqual(['one', 'two', 'three']);
    expect(await lossRows()).toEqual([]);
  });

  it('keeps events that arrive during the wait behind the ones that failed', async () => {
    failWrites({ times: 2 });

    append({ labels: ['one', 'two'] });
    await vi.advanceTimersByTimeAsync(50);
    append({ labels: ['three'] });
    await vi.advanceTimersByTimeAsync(100);
    append({ labels: ['four'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await storedLabels()).toEqual(['one', 'two', 'three', 'four']);
  });

  it('writes no event twice when the failed write had landed', async () => {
    failWrites({ times: 1, isWritten: true });

    append({ labels: ['one', 'two'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await storedLabels()).toEqual(['one', 'two']);
    expect(await lossRows()).toEqual([]);
  });

  it('writes a single event once when its failed write had landed', async () => {
    failWrites({ times: 1, isWritten: true });

    append({ labels: ['one'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await storedLabels()).toEqual(['one']);
    expect(await lossRows()).toEqual([]);
  });

  it('loses only the row the table always refuses, and says so on its session', async () => {
    await refuseRows();

    append({ labels: ['one', 'two', 'poison', 'four', 'five'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await storedLabels()).toEqual(['one', 'two', 'four', 'five']);
    expect(await lossRows()).toEqual([
      {
        title: LOSS_TITLE,
        body: `${REFUSED}\nCopy what you need before you close Goodboy.`,
        session_id: seeded.sessionId,
      },
    ]);
  });

  it('stops trying after a permanent failure, reports it and saves what comes later', async () => {
    const writes = failWrites({ times: Number.POSITIVE_INFINITY });

    append({ labels: ['one', 'two'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);
    const attempts = writes.attempts();
    await vi.advanceTimersByTimeAsync(10 * ALL_RETRIES_MS);

    expect(attempts).toBe(6);
    expect(writes.attempts()).toBe(attempts);
    expect(await lossRows()).toHaveLength(1);

    vi.restoreAllMocks();
    append({ labels: ['three'] });
    await vi.advanceTimersByTimeAsync(0);
    expect(await storedLabels()).toEqual(['three']);
  });

  it('shows the loss once the database accepts writes again', async () => {
    failWrites({
      times: Number.POSITIVE_INFINITY,
      match: /INSERT INTO (turn_events|notifications)/,
    });
    append({ labels: ['one'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);
    expect(await lossRows()).toEqual([]);

    vi.restoreAllMocks();
    append({ labels: ['two'] });
    await vi.advanceTimersByTimeAsync(0);

    expect(await storedLabels()).toEqual(['two']);
    expect(await lossRows()).toHaveLength(1);
  });

  it('keeps the loss until its own notice is stored, however many events are saved before', async () => {
    const execute = storySqlite().execute.bind(storySqlite());
    let areEventsRefused = true;
    vi.spyOn(storySqlite(), 'execute').mockImplementation(async (sql, params) => {
      const isRefused =
        sql.includes('INSERT INTO notifications') ||
        (areEventsRefused && sql.includes('INSERT INTO turn_events'));
      if (isRefused) {
        throw new Error('database is locked');
      }
      return execute(sql, params);
    });
    append({ labels: ['one'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);
    areEventsRefused = false;
    append({ labels: ['two'] });
    await vi.advanceTimersByTimeAsync(0);
    expect(await storedLabels()).toEqual(['two']);
    expect(await lossRows()).toEqual([]);

    vi.restoreAllMocks();
    append({ labels: ['three'] });
    await vi.advanceTimersByTimeAsync(0);

    expect(await lossRows()).toHaveLength(1);
  });

  it('tells a loss once when its notice is stored', async () => {
    await refuseRows();
    append({ labels: ['poison'] });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);
    expect(await lossRows()).toHaveLength(1);
    await storySqlite().execute('DELETE FROM notifications');

    append({ labels: ['two'] });
    await vi.advanceTimersByTimeAsync(0);

    expect(await storedLabels()).toEqual(['two']);
    expect(await lossRows()).toEqual([]);
  });

  it('saves the partial text still held when asked whether the events are saved', async () => {
    const partial = { ...textEvent({ label: 'last words' }), isPartial: true } as const;
    useAppStore.getState().appendTurnEvent(seeded.agentId, seeded.sessionId, partial);

    await turnEventsSaved();

    expect(await storedLabels()).toEqual(['last words']);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits for the retry when asked whether the events are saved', async () => {
    failWrites({ times: 1 });
    append({ labels: ['one'] });
    await vi.advanceTimersByTimeAsync(50);
    append({ labels: ['two'] });

    let labels: ReadonlyArray<string> = [];
    void turnEventsSaved().then(async () => {
      labels = await storedLabels();
    });
    await vi.advanceTimersByTimeAsync(20);
    expect(labels).toEqual([]);
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(labels).toEqual(['one', 'two']);
  });

  it('answers whether the events are saved even while new ones keep failing', async () => {
    failWrites({ times: Number.POSITIVE_INFINITY });
    append({ labels: ['one'] });
    await vi.advanceTimersByTimeAsync(0);
    const onSettled = vi.fn();
    void turnEventsSaved().then(onSettled);

    for (let step = 0; step < 50; step += 1) {
      append({ labels: [`late ${step}`] });
      await vi.advanceTimersByTimeAsync(100);
    }

    expect(onSettled).toHaveBeenCalledOnce();
  });

  it('gives up in bounded time when every write of a large batch fails slowly', async () => {
    const db = storySqlite();
    const execute = vi.spyOn(db, 'execute').mockImplementation(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 5000);
      });
      throw new Error('database is locked');
    });
    append({ labels: Array.from({ length: 200 }, (_, index) => `event ${index}`) });
    const onSettled = vi.fn();
    void turnEventsSaved().then(onSettled);

    await vi.advanceTimersByTimeAsync(40_000);

    expect(onSettled).toHaveBeenCalledOnce();
    expect(execute.mock.calls.length).toBeLessThan(10);
  });

  it('writes nothing back to an agent deleted during the wait, and keeps the rest', async () => {
    const gone = { sessionId: seeded.sessionId, agentId: nextAgentId() };
    await insertAgent(storySqlite(), {
      id: gone.agentId,
      sessionId: gone.sessionId,
      ordinal: 2,
      name: 'Agent 2',
      status: 'running',
    });
    failWrites({ times: 1 });
    useAppStore
      .getState()
      .appendTurnEvent(gone.agentId, gone.sessionId, textEvent({ label: 'gone' }));
    append({ labels: ['kept'] });
    await vi.advanceTimersByTimeAsync(50);

    await purgeAgentForDelete({ db: storySqlite(), id: gone.agentId });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await rowsOf({ sql: 'SELECT agent_id FROM turn_events' })).toEqual([
      { agent_id: seeded.agentId },
    ]);
    expect(await lossRows()).toEqual([]);
  });

  it('writes nothing for an agent deleted while its events waited behind another batch', async () => {
    const gone = { sessionId: seeded.sessionId, agentId: nextAgentId() };
    await insertAgent(storySqlite(), {
      id: gone.agentId,
      sessionId: gone.sessionId,
      ordinal: 2,
      name: 'Agent 2',
      status: 'running',
    });
    failWrites({ times: 1 });
    append({ labels: ['kept'] });
    await vi.advanceTimersByTimeAsync(50);
    useAppStore
      .getState()
      .appendTurnEvent(gone.agentId, gone.sessionId, textEvent({ label: 'gone' }));
    await vi.advanceTimersByTimeAsync(0);

    await purgeAgentForDelete({ db: storySqlite(), id: gone.agentId });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await rowsOf({ sql: 'SELECT agent_id FROM turn_events' })).toEqual([
      { agent_id: seeded.agentId },
    ]);
  });

  it.each(['agent', 'session'] as const)(
    'writes nothing back when another window deletes the %s right before the late write',
    async (deleted) => {
      const db = storySqlite();
      const execute = db.execute.bind(db);
      let attempts = 0;
      vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
        if (!sql.includes('INSERT INTO turn_events')) {
          return execute(sql, params);
        }
        attempts += 1;
        if (attempts === 1) {
          throw new Error('database is locked');
        }
        if (deleted === 'agent') {
          await purgeAgentForDelete({ db, id: seeded.agentId });
        }
        if (deleted === 'session') {
          await purgeSessionForDelete({ db, id: seeded.sessionId });
        }
        return execute(sql, params);
      });

      append({ labels: ['one', 'two'] });
      await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

      expect(attempts).toBe(2);
      expect(await storedLabels()).toEqual([]);
      expect(await lossRows()).toEqual([]);
    },
  );

  it('writes nothing back to a session deleted during the wait', async () => {
    failWrites({ times: 1 });
    append({ labels: ['one', 'two'] });
    await vi.advanceTimersByTimeAsync(50);

    await purgeSessionForDelete({ db: storySqlite(), id: seeded.sessionId });
    await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS);

    expect(await storedLabels()).toEqual([]);
    expect(await lossRows()).toEqual([]);
  });
});
