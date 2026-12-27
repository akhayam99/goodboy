import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { runDatabaseHygiene } from '../maintenance/runDatabaseHygiene';
import { DAY_MS } from '../maintenance/retention';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { findImportedSession, insertImportedTurnEvents } from './imported-turn-event';
import {
  insertTurnEvent,
  insertTurnEventsBatch,
  listAgentRunIdsForSession,
  listLatestTurnEventsForAgent,
  listTurnEventEntriesForAgent,
} from './turn-event';

const NOW = Date.UTC(2026, 11, 25, 9, 0, 0);
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });
const SOURCE = { tool: 'codex', sourceSessionId: 'mock-1' } as const;

type EventParams = {
  readonly text: string;
  readonly daysAgo: number;
  readonly runId?: string;
};

const userText = ({ text, daysAgo, runId = 'import:codex:mock-1:1' }: EventParams): TurnEvent => ({
  kind: 'user_text',
  runId: brandId<ProviderRunId>({ value: runId }),
  text,
  at: brandId<IsoDateTime>({ value: new Date(NOW - daysAgo * DAY_MS).toISOString() }),
});

const textsOf = (events: ReadonlyArray<TurnEvent>): ReadonlyArray<string> =>
  events.flatMap((event) => (event.kind === 'user_text' ? [event.text] : []));

describe('imported turn events', () => {
  let db: Database;

  const importOld = ({ total }: { readonly total: number }) =>
    insertImportedTurnEvents({
      db,
      ...SOURCE,
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      events: Array.from({ length: total }, (_, index) =>
        userText({ text: `message ${index}`, daysAgo: 200 }),
      ),
      importedAtMs: NOW,
    });

  const storedEvents = async (): Promise<ReadonlyArray<TurnEvent>> =>
    (await listTurnEventEntriesForAgent({ db, agentId: AGENT_ID })).map(({ event }) => event);

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [WORKSPACE_ID, 'Harborline', 'harborline', NOW, NOW],
    );
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       VALUES (?, ?, 'Ledger credit', 'idle', ?, ?)`,
      [SESSION_ID, WORKSPACE_ID, NOW, NOW],
    );
    await db.execute(
      "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, 'generalist', 'pending')",
      [AGENT_ID, SESSION_ID],
    );
  });

  it('keeps a conversation of 200 days ago through the cleanup', async () => {
    await importOld({ total: 3 });
    await runDatabaseHygiene({ db, now: NOW + DAY_MS });

    const events = await storedEvents();
    expect(textsOf(events)).toEqual(['message 0', 'message 1', 'message 2']);
    expect(events[0]?.at).toBe(new Date(NOW - 200 * DAY_MS).toISOString());
  });

  it('reads the rows back in order, before a message sent after the import', async () => {
    await importOld({ total: 450 });
    await insertTurnEventsBatch(db, [
      {
        id: 'live-1',
        sessionId: SESSION_ID,
        agentId: AGENT_ID,
        event: userText({ text: 'go on', daysAgo: 0, runId: 'run-1' }),
      },
    ]);

    const all = textsOf(await storedEvents());
    expect(all).toEqual([
      ...Array.from({ length: 450 }, (_, index) => `message ${index}`),
      'go on',
    ]);
    const latest = await listLatestTurnEventsForAgent({ db, agentId: AGENT_ID, limit: 2 });
    expect(textsOf(latest.events)).toEqual(['message 449', 'go on']);
  });

  it('never counts an imported turn as a run of the agent', async () => {
    await importOld({ total: 2 });
    await insertTurnEvent(db, {
      id: 'live-1',
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      event: userText({ text: 'go on', daysAgo: 0, runId: 'run-1' }),
    });

    expect((await listAgentRunIdsForSession(db, SESSION_ID)).get(AGENT_ID)).toEqual(['run-1']);
  });

  it('writes nothing when one row of a later batch is refused', async () => {
    await db.execute(
      "INSERT INTO turn_events (id, session_id, agent_id, payload, created_at) VALUES (?, ?, ?, '{}', ?)",
      [`import:codex:mock-1:${AGENT_ID}:300`, SESSION_ID, AGENT_ID, NOW],
    );

    await expect(importOld({ total: 400 })).rejects.toThrow();

    const rows = await db.select<{ n: number }>('SELECT COUNT(*) AS n FROM turn_events');
    expect(rows[0]?.n).toBe(1);
  });

  it('finds the session an earlier import made, until it is deleted or archived', async () => {
    const find = (sourceSessionId: string) =>
      findImportedSession({ db, workspaceId: WORKSPACE_ID, tool: 'codex', sourceSessionId });
    expect(await find('mock-1')).toBeNull();

    await importOld({ total: 1 });
    expect(await find('mock-1')).toBe(SESSION_ID);
    expect(await find('mock')).toBeNull();
    expect(await find('mock-10')).toBeNull();

    await db.execute('UPDATE sessions SET archived_at = ? WHERE id = ?', [NOW, SESSION_ID]);
    expect(await find('mock-1')).toBeNull();
    await db.execute('UPDATE sessions SET archived_at = NULL, deleted_at = ? WHERE id = ?', [
      NOW,
      SESSION_ID,
    ]);
    expect(await find('mock-1')).toBeNull();
  });
});
