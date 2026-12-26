import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import type { Database } from '../client';
import { listMessagesForAgent } from '../queries/message';
import { archiveSession, unarchiveSession } from '../queries/session';
import { setSetting } from '../queries/settings';
import { hasTrimmedTranscript } from '../queries/transcript-trim';
import { listTurnEventsForAgent } from '../queries/turn-event';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { runDatabaseHygiene } from './runDatabaseHygiene';
import { TRANSCRIPT_RETENTION_KEY } from './transcriptRetention';

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;
const LONG_AGO = NOW - 200 * DAY_MS;

type SessionParams = {
  readonly db: Database;
  readonly id: string;
  readonly archivedAt?: number;
  readonly deletedAt?: number;
};

const seedSession = async ({ db, id, archivedAt, deletedAt }: SessionParams): Promise<AgentId> => {
  await db.execute(
    `INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at)
     VALUES ('workspace-1', 'Harborline', 'harborline', ?, ?)`,
    [LONG_AGO, LONG_AGO],
  );
  await db.execute(
    `INSERT INTO sessions
       (id, workspace_id, goal, state_kind, created_at, updated_at, archived_at, deleted_at)
     VALUES (?, 'workspace-1', 'Settle the ledger', 'idle', ?, ?, ?, ?)`,
    [id, LONG_AGO, LONG_AGO, archivedAt ?? null, deletedAt ?? null],
  );
  await db.execute(
    `INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, 'Lead', 'completed')`,
    [`${id}-lead`, id],
  );
  return brandId<AgentId>({ value: `${id}-lead` });
};

type TurnParams = {
  readonly db: Database;
  readonly id: string;
  readonly at: number;
};

const seedTurn = async ({ db, id, at }: TurnParams): Promise<void> => {
  const iso = new Date(at).toISOString();
  await db.execute(
    `INSERT INTO messages (id, session_id, agent_id, role, content, created_at)
     VALUES (?, ?, ?, 'user', 'Round the totals', ?), (?, ?, ?, 'assistant', 'Rounded', ?)`,
    [`${id}-ask-${at}`, id, `${id}-lead`, at, `${id}-reply-${at}`, id, `${id}-lead`, at + 1],
  );
  await db.execute(
    `INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
     VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
    [
      `${id}-user-${at}`,
      id,
      `${id}-lead`,
      JSON.stringify({ kind: 'user_text', runId: 'run-1', text: 'Round the totals', at: iso }),
      at,
      `${id}-text-${at}`,
      id,
      `${id}-lead`,
      JSON.stringify({ kind: 'assistant_text', runId: 'run-1', delta: 'Rounded', at: iso }),
      at + 1,
    ],
  );
};

type FillParams = {
  readonly db: Database;
  readonly id: string;
  readonly rows: number;
  readonly at: number;
};

const fillEvents = async ({ db, id, rows, at }: FillParams): Promise<void> => {
  await db.execute(
    `WITH RECURSIVE sequence(value) AS (
       SELECT 1 UNION ALL SELECT value + 1 FROM sequence WHERE value < ?
     )
     INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
     SELECT ? || '-fill-' || value, ?, ?, '{}', ? FROM sequence`,
    [rows, id, id, `${id}-lead`, at],
  );
};

const countEvents = async ({ db, id }: { readonly db: Database; readonly id: string }) => {
  const rows = await db.select<{ n: number }>(
    'SELECT COUNT(*) AS n FROM turn_events WHERE session_id = ?',
    [id],
  );
  return rows[0]?.n ?? 0;
};

describe('the chats boot hygiene deletes', () => {
  it('keeps the whole chat of an open session, however old it is', async () => {
    const db = await makeMigratedTestDatabase();
    const agentId = await seedSession({ db, id: 'open' });
    await seedTurn({ db, id: 'open', at: LONG_AGO });
    await seedTurn({ db, id: 'open', at: NOW - DAY_MS });

    const result = await runDatabaseHygiene({ db, now: NOW });

    expect((await listTurnEventsForAgent(db, agentId)).map((event) => event.kind)).toEqual([
      'user_text',
      'assistant_text',
      'user_text',
      'assistant_text',
    ]);
    expect(result.turnEventRowsDeleted).toBe(0);
  });

  it('keeps the chat of an open session past the row limit', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSession({ db, id: 'open' });
    await fillEvents({ db, id: 'open', rows: 200_010, at: NOW - DAY_MS });

    await runDatabaseHygiene({ db, now: NOW });

    expect(await countEvents({ db, id: 'open' })).toBe(200_010);
  });

  it('counts only closed sessions toward the row limit', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSession({ db, id: 'open' });
    await seedSession({ db, id: 'archived', archivedAt: NOW - DAY_MS });
    await fillEvents({ db, id: 'archived', rows: 50, at: NOW - 3 * DAY_MS });
    await fillEvents({ db, id: 'open', rows: 200_000, at: NOW - 2 * DAY_MS });

    await runDatabaseHygiene({ db, now: NOW });

    expect(await countEvents({ db, id: 'archived' })).toBe(50);
    expect(await countEvents({ db, id: 'open' })).toBe(200_000);
  });

  it('keeps a long chat archived a minute ago, even past the row limit', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSession({ db, id: 'archived', archivedAt: NOW - 60_000 });
    await fillEvents({ db, id: 'archived', rows: 200_010, at: LONG_AGO });

    await runDatabaseHygiene({ db, now: NOW });

    expect(await countEvents({ db, id: 'archived' })).toBe(200_010);
  });

  it('past the row limit, deletes the chat closed longest ago and counts the recent ones', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSession({ db, id: 'recent', archivedAt: NOW - 29 * DAY_MS });
    await seedSession({ db, id: 'middle', archivedAt: NOW - 40 * DAY_MS });
    await seedSession({ db, id: 'oldest', archivedAt: NOW - 60 * DAY_MS });
    await fillEvents({ db, id: 'recent', rows: 199_900, at: LONG_AGO });
    await fillEvents({ db, id: 'middle', rows: 80, at: LONG_AGO });
    await fillEvents({ db, id: 'oldest', rows: 50, at: NOW - 61 * DAY_MS });

    await runDatabaseHygiene({ db, now: NOW });

    expect(await countEvents({ db, id: 'recent' })).toBe(199_900);
    expect(await countEvents({ db, id: 'middle' })).toBe(80);
    expect(await countEvents({ db, id: 'oldest' })).toBe(20);
  });

  it('keeps an old chat for the whole period after its session is archived', async () => {
    const db = await makeMigratedTestDatabase();
    const agentId = await seedSession({ db, id: 'late' });
    await seedTurn({ db, id: 'late', at: LONG_AGO });
    await db.execute('UPDATE sessions SET archived_at = ? WHERE id = ?', [
      NOW - 89 * DAY_MS,
      'late',
    ]);

    await runDatabaseHygiene({ db, now: NOW });
    expect(await listTurnEventsForAgent(db, agentId)).toHaveLength(2);

    await runDatabaseHygiene({ db, now: NOW + 2 * DAY_MS });
    expect(await listTurnEventsForAgent(db, agentId)).toEqual([]);
  });

  it('starts the period again when a session is restored and archived once more', async () => {
    const db = await makeMigratedTestDatabase();
    const sessionId = brandId<SessionId>({ value: 'back' });
    const agentId = await seedSession({ db, id: 'back', archivedAt: LONG_AGO });
    await seedTurn({ db, id: 'back', at: LONG_AGO });
    await unarchiveSession(db, sessionId);
    await archiveSession(db, sessionId);

    await runDatabaseHygiene({ db, now: Date.now() });

    expect(await listTurnEventsForAgent(db, agentId)).toHaveLength(2);
  });

  it('deletes old chats of archived and deleted sessions and leaves their messages', async () => {
    const db = await makeMigratedTestDatabase();
    const archived = await seedSession({ db, id: 'archived', archivedAt: LONG_AGO });
    const deleted = await seedSession({ db, id: 'deleted', deletedAt: LONG_AGO });
    await seedTurn({ db, id: 'archived', at: LONG_AGO });
    await seedTurn({ db, id: 'deleted', at: LONG_AGO });

    const result = await runDatabaseHygiene({ db, now: NOW });

    expect(result.turnEventRowsDeleted).toBe(4);
    expect(await listTurnEventsForAgent(db, archived)).toEqual([]);
    expect(await listTurnEventsForAgent(db, deleted)).toEqual([]);
    expect((await listMessagesForAgent(db, archived)).map((message) => message.content)).toEqual([
      'Round the totals',
      'Rounded',
    ]);
  });
});

describe('the period the user picked', () => {
  it.each([
    { value: '180', daysClosed: 179, left: 2 },
    { value: '180', daysClosed: 181, left: 0 },
    { value: '365', daysClosed: 199, left: 2 },
    { value: '90', daysClosed: 91, left: 0 },
  ])(
    'with $value days, a chat closed $daysClosed days ago keeps $left rows',
    async ({ value, daysClosed, left }) => {
      const db = await makeMigratedTestDatabase();
      await seedSession({ db, id: 'archived', archivedAt: NOW - daysClosed * DAY_MS });
      await seedTurn({ db, id: 'archived', at: LONG_AGO });
      await setSetting(db, TRANSCRIPT_RETENTION_KEY, value);

      await runDatabaseHygiene({ db, now: NOW });

      expect(await countEvents({ db, id: 'archived' })).toBe(left);
    },
  );

  it.each(['never', '', '0', '-1', '30', '90 days', 'NaN', '{}'])(
    'deletes nothing by age or by count when the value is "%s"',
    async (value) => {
      const db = await makeMigratedTestDatabase();
      await seedSession({ db, id: 'archived', archivedAt: LONG_AGO });
      await seedTurn({ db, id: 'archived', at: LONG_AGO });
      await setSetting(db, TRANSCRIPT_RETENTION_KEY, value);

      const result = await runDatabaseHygiene({ db, now: NOW });

      expect(result.turnEventRowsDeleted).toBe(0);
      expect(await countEvents({ db, id: 'archived' })).toBe(2);
    },
  );

  it('keeps every row past the limit when the user picked never', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSession({ db, id: 'archived', archivedAt: NOW - DAY_MS });
    await fillEvents({ db, id: 'archived', rows: 200_010, at: NOW - 2 * DAY_MS });
    await setSetting(db, TRANSCRIPT_RETENTION_KEY, 'never');

    await runDatabaseHygiene({ db, now: NOW });

    expect(await countEvents({ db, id: 'archived' })).toBe(200_010);
  });

  it('deletes no chat and fails out loud when the setting cannot be read', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSession({ db, id: 'archived', archivedAt: LONG_AGO });
    await seedTurn({ db, id: 'archived', at: LONG_AGO });
    const unreadable: Database = {
      exec: (sql) => db.exec(sql),
      execute: (sql, params) => db.execute(sql, params),
      select: (sql, params) =>
        sql.includes('FROM settings')
          ? Promise.reject(new Error('database is locked'))
          : db.select(sql, params),
      transaction: (params) => db.transaction(params),
    };

    await expect(runDatabaseHygiene({ db: unreadable, now: NOW })).rejects.toThrow(
      'database is locked',
    );

    expect(await countEvents({ db, id: 'archived' })).toBe(2);
  });
});

describe('hasTrimmedTranscript', () => {
  it('says so once the whole chat is gone, and when only its start is', async () => {
    const db = await makeMigratedTestDatabase();
    const agentId = await seedSession({ db, id: 'archived', archivedAt: LONG_AGO });
    await seedTurn({ db, id: 'archived', at: LONG_AGO });
    expect(await hasTrimmedTranscript({ db, agentId, now: NOW })).toBe(false);

    await runDatabaseHygiene({ db, now: NOW });
    expect(await hasTrimmedTranscript({ db, agentId, now: NOW })).toBe(true);

    await seedTurn({ db, id: 'archived', at: NOW });
    expect(await hasTrimmedTranscript({ db, agentId, now: NOW })).toBe(true);
  });

  it('says no for an agent that never ran and for a message whose events are being written', async () => {
    const db = await makeMigratedTestDatabase();
    const agentId = await seedSession({ db, id: 'open' });
    expect(await hasTrimmedTranscript({ db, agentId, now: NOW })).toBe(false);

    await db.execute(
      `INSERT INTO messages (id, session_id, agent_id, role, content, created_at)
       VALUES ('sent', 'open', ?, 'user', 'Round the totals', ?)`,
      [agentId, NOW - 500],
    );
    expect(await hasTrimmedTranscript({ db, agentId, now: NOW })).toBe(false);
  });
});
