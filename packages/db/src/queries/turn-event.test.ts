import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  countUserTextEvents,
  findUndecidedPermissionAsk,
  insertTurnEvent,
  insertTurnEventsBatch,
  insertLiveTurnEvents,
  listAgentRunIdsForSession,
  listTurnEventEntriesForAgent,
  listLatestTurnEventsForAgent,
  readFirstUserText,
} from './turn-event';

const workspaceId = 'workspace-1' as WorkspaceId;
const sessionId = 'session-1' as SessionId;
const agentId = 'agent-1' as AgentId;
const otherAgentId = 'agent-2' as AgentId;
const runId = 'run-1' as ProviderRunId;
const at = '2026-07-30T10:00:00.000Z' as IsoDateTime;

describe('turn event queries', () => {
  let db: Database;

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    const now = Date.now();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [workspaceId, 'workspace', '/tmp/workspace', now, now],
    );
    await db.execute(
      'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [sessionId, workspaceId, 'goal', 'idle', now, now],
    );
    await db.execute(
      `INSERT INTO agents (id, session_id, ordinal, name, status)
       VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
      [
        agentId,
        sessionId,
        0,
        'agent one',
        'pending',
        otherAgentId,
        sessionId,
        1,
        'agent two',
        'pending',
      ],
    );
  });

  it('finds a delivered turn by its delivery id for that agent only', async () => {
    await insertTurnEvent(db, {
      id: 'event-1',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'queued', deliveryId: 'queue:q1', at },
    });
    await insertTurnEvent(db, {
      id: 'event-2',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'plain', at },
    });

    await expect(countUserTextEvents({ db, agentId, deliveryId: 'queue:q1' })).resolves.toBe(1);
    await expect(countUserTextEvents({ db, agentId, deliveryId: 'queue:q2' })).resolves.toBe(0);
    await expect(
      countUserTextEvents({ db, agentId: otherAgentId, deliveryId: 'queue:q1' }),
    ).resolves.toBe(0);
    await expect(countUserTextEvents({ db, agentId })).resolves.toBe(2);
  });

  it('writes an event again without a second row or an error', async () => {
    const entryOf = (id: string) => ({
      id,
      sessionId,
      agentId,
      event: { kind: 'user_text' as const, runId, text: id, at },
    });
    await insertTurnEvent(db, entryOf('event-1'));
    await insertTurnEvent(db, entryOf('event-1'));
    await insertTurnEventsBatch(db, [entryOf('event-1'), entryOf('event-2')]);

    const stored = await listTurnEventEntriesForAgent({ db, agentId });
    expect(stored.map((entry) => entry.id)).toEqual(['event-1', 'event-2']);
  });

  it('writes the live events in order, once, and none of a deleted agent or session', async () => {
    const entryOf = ({
      id,
      owner = agentId,
    }: {
      readonly id: string;
      readonly owner?: AgentId;
    }) => ({
      id,
      sessionId,
      agentId: owner,
      event: { kind: 'user_text' as const, runId, text: id, at },
    });
    const idsOf = async (owner: AgentId) =>
      (await listTurnEventEntriesForAgent({ db, agentId: owner })).map((entry) => entry.id);
    await db.execute('UPDATE agents SET deleted_at = 1 WHERE id = ?', [otherAgentId]);
    const gone = entryOf({ id: 'gone', owner: otherAgentId });

    await insertLiveTurnEvents({ db, inserts: [entryOf({ id: 'one' }), gone] });
    await insertLiveTurnEvents({
      db,
      inserts: [entryOf({ id: 'one' }), entryOf({ id: 'two' }), entryOf({ id: 'three' })],
    });
    expect(await idsOf(agentId)).toEqual(['one', 'two', 'three']);
    expect(await idsOf(otherAgentId)).toEqual([]);

    await db.execute('UPDATE sessions SET deleted_at = 1 WHERE id = ?', [sessionId]);
    await insertLiveTurnEvents({ db, inserts: [entryOf({ id: 'four' })] });
    expect(await idsOf(agentId)).toEqual(['one', 'two', 'three']);
  });

  it('counts only user_text payloads for the requested agent', async () => {
    await insertTurnEvent(db, {
      id: 'event-1',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'first', at },
    });
    await insertTurnEvent(db, {
      id: 'event-2',
      sessionId,
      agentId,
      event: { kind: 'assistant_text', runId, delta: 'reply', at },
    });
    await insertTurnEvent(db, {
      id: 'event-3',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'second', at },
    });
    await insertTurnEvent(db, {
      id: 'event-4',
      sessionId,
      agentId: otherAgentId,
      event: { kind: 'user_text', runId, text: 'other agent', at },
    });

    await expect(countUserTextEvents({ db, agentId })).resolves.toBe(2);
    await expect(countUserTextEvents({ db, agentId: otherAgentId })).resolves.toBe(1);
  });

  it('reads the first user_text of one agent, or null when it has none', async () => {
    await insertTurnEvent(db, {
      id: 'event-1',
      sessionId,
      agentId,
      event: { kind: 'assistant_text', runId, delta: 'reply', at },
    });
    await insertTurnEvent(db, {
      id: 'event-2',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'Fix the ledger-core retry', at },
    });
    await insertTurnEvent(db, {
      id: 'event-3',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'second', at },
    });

    await expect(readFirstUserText({ db, agentId })).resolves.toBe('Fix the ledger-core retry');
    await expect(readFirstUserText({ db, agentId: otherAgentId })).resolves.toBeNull();
  });

  it('reads the operator ask before any user_text, and never a delivery Auto sent', async () => {
    await insertTurnEvent(db, {
      id: 'event-delivered',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'Artifacts in this tree', deliveredBy: 'auto', at },
    });
    await insertTurnEvent(db, {
      id: 'event-legacy',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'legacy text', at },
    });
    await insertTurnEvent(db, {
      id: 'event-ask',
      sessionId,
      agentId,
      event: { kind: 'operator_text', runId, text: 'Add refunds to payments-api', at },
    });
    await insertTurnEvent(db, {
      id: 'event-delivered-only',
      sessionId,
      agentId: otherAgentId,
      event: { kind: 'user_text', runId, text: 'Artifacts in this tree', deliveredBy: 'auto', at },
    });

    await expect(readFirstUserText({ db, agentId })).resolves.toBe('Add refunds to payments-api');
    await expect(readFirstUserText({ db, agentId: otherAgentId })).resolves.toBeNull();
  });

  it('keeps who delivered a user_text, and never counts the operator echo as a turn', async () => {
    await insertTurnEvent(db, {
      id: 'event-delivered',
      sessionId,
      agentId,
      event: {
        kind: 'user_text',
        runId,
        text: 'STATE OF THIS CONVERSATION',
        deliveredBy: 'auto',
        at,
      },
    });
    await insertTurnEvent(db, {
      id: 'event-echo',
      sessionId,
      agentId,
      event: { kind: 'operator_text', runId, text: 'Also cover refunds.', at },
    });
    await insertTurnEvent(db, {
      id: 'event-huge',
      sessionId,
      agentId,
      event: {
        kind: 'user_text',
        runId,
        text: 'x'.repeat(2_000_000),
        deliveredBy: 'auto',
        at,
      },
    });

    const { events } = await listLatestTurnEventsForAgent({ db, agentId, limit: 50 });

    expect(events.map((event) => event.kind)).toEqual(['user_text', 'operator_text', 'user_text']);
    expect(events[0]).toMatchObject({ deliveredBy: 'auto' });
    expect(events[2]).toMatchObject({ deliveredBy: 'auto' });
    await expect(countUserTextEvents({ db, agentId })).resolves.toBe(2);
  });

  it('finds the ask of a run that nobody decided, and none once it was decided', async () => {
    const ask = (toolUseId: string, id: string) =>
      insertTurnEvent(db, {
        id,
        sessionId,
        agentId,
        event: {
          kind: 'permission_request',
          runId,
          toolUseId,
          toolName: 'Bash',
          input: { command: 'pnpm test' },
          at,
        },
      });
    await ask('tool-1', 'event-ask-1');
    await insertTurnEvent(db, {
      id: 'event-decision-1',
      sessionId,
      agentId,
      event: {
        kind: 'permission_decision',
        runId,
        toolUseId: 'tool-1',
        decision: 'allow',
        ruleId: null,
        decidedBy: 'user',
        at,
      },
    });

    expect(await findUndecidedPermissionAsk({ db, agentId, runId })).toBeNull();

    await ask('tool-2', 'event-ask-2');

    expect(await findUndecidedPermissionAsk({ db, agentId, runId })).toEqual({
      runId,
      toolUseId: 'tool-2',
      at,
    });
    expect(await findUndecidedPermissionAsk({ db, agentId: otherAgentId, runId })).toBeNull();
  });

  it('lists the stored id with each event of one agent, oldest first', async () => {
    await insertTurnEvent(db, {
      id: 'event-first',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'Reconcile Harborline', at },
    });
    await insertTurnEvent(db, {
      id: 'event-second',
      sessionId,
      agentId,
      event: { kind: 'assistant_text', runId, delta: 'Done.', at },
    });
    await insertTurnEvent(db, {
      id: 'event-other',
      sessionId,
      agentId: otherAgentId,
      event: { kind: 'user_text', runId, text: 'Another agent', at },
    });

    const entries = await listTurnEventEntriesForAgent({ db, agentId });

    expect(entries.map((entry) => entry.id)).toEqual(['event-first', 'event-second']);
    expect(entries.map((entry) => entry.event.kind)).toEqual(['user_text', 'assistant_text']);
  });

  it('round-trips the operator note stored on an orchestrator decision', async () => {
    await insertTurnEvent(db, {
      id: 'event-5',
      sessionId,
      agentId,
      event: {
        kind: 'orchestrator_decision',
        runId,
        action: 'next',
        reason: 'the tests come next',
        stepName: 'write the gate tests',
        operatorNote: 'the gate is in place but its tests are missing',
        at,
      },
    });

    const { events } = await listLatestTurnEventsForAgent({ db, agentId, limit: 50 });
    const decision = events.find((event) => event.kind === 'orchestrator_decision');
    expect(decision).toBeDefined();
    if (decision?.kind !== 'orchestrator_decision') {
      return;
    }
    expect(decision.operatorNote).toBe('the gate is in place but its tests are missing');
  });

  it('does not persist unknown provider payloads', async () => {
    await insertTurnEvent(db, {
      id: 'event-unknown',
      sessionId,
      agentId,
      event: {
        kind: 'unknown_payload',
        runId,
        adapter: 'provider',
        payloadType: 'rate_limit',
        raw: { message: 'noise' },
        at,
      },
    });

    await expect(listLatestTurnEventsForAgent({ db, agentId, limit: 50 })).resolves.toEqual({
      events: [],
      isWhole: true,
    });
  });

  it('stores oversized payloads as valid bounded events with a marker', async () => {
    await insertTurnEvent(db, {
      id: 'event-large',
      sessionId,
      agentId,
      event: {
        kind: 'tool_call_end',
        runId,
        toolUseId: 'tool-large',
        output: { body: 'x'.repeat(100_000) },
        isError: false,
        at,
      },
    });

    const rows = await db.select<{ payload: string }>(
      'SELECT payload FROM turn_events WHERE id = ?',
      ['event-large'],
    );
    const { events } = await listLatestTurnEventsForAgent({ db, agentId, limit: 50 });
    expect(new TextEncoder().encode(rows[0]?.payload).byteLength).toBeLessThanOrEqual(64 * 1024);
    expect(events[0]).toMatchObject({ kind: 'tool_call_end', output: '…[truncated]' });
  });

  it('keeps how an oversized queued message was sent', async () => {
    await insertTurnEvent(db, {
      id: 'event-large-queued',
      sessionId,
      agentId,
      event: { kind: 'user_text', runId, text: 'x'.repeat(100_000), sentVia: 'queued', at },
    });

    const { events } = await listLatestTurnEventsForAgent({ db, agentId, limit: 50 });
    expect(events[0]).toMatchObject({ kind: 'user_text', sentVia: 'queued' });
  });

  it('counts an unreadable row when it says whether older ones are left', async () => {
    for (const id of ['event-1', 'event-2', 'event-3']) {
      await insertTurnEvent(db, {
        id,
        sessionId,
        agentId,
        event: { kind: 'user_text', runId, text: id, at },
      });
    }
    await db.execute("UPDATE turn_events SET payload = '{}' WHERE id = 'event-3'");

    const page = await listLatestTurnEventsForAgent({ db, agentId, limit: 2 });

    expect(page.events).toMatchObject([{ text: 'event-2' }]);
    expect(page.isWhole).toBe(false);
  });

  it('lists each run of each agent once, in the order it first spoke', async () => {
    const secondRun = brandId<ProviderRunId>({ value: 'run-2' });
    const rows: ReadonlyArray<readonly [AgentId, ProviderRunId]> = [
      [agentId, runId],
      [otherAgentId, secondRun],
      [agentId, runId],
      [agentId, secondRun],
      [agentId, brandId<ProviderRunId>({ value: 'history' })],
    ];
    for (const [index, [owner, run]] of rows.entries()) {
      await insertTurnEvent(db, {
        id: `event-run-${index}`,
        sessionId,
        agentId: owner,
        event: {
          kind: 'assistant_text',
          runId: run,
          delta: 'step',
          at: brandId<IsoDateTime>({ value: `2026-07-30T10:0${index}:00.000Z` }),
        },
      });
    }
    await db.execute(
      'INSERT INTO turn_events (id, session_id, agent_id, payload, created_at) VALUES (?, ?, ?, ?, ?)',
      ['event-broken', sessionId, agentId, '{not json', Date.now()],
    );

    const runs = await listAgentRunIdsForSession(db, sessionId);

    expect([...runs.entries()]).toEqual([
      [agentId, [runId, secondRun]],
      [otherAgentId, [secondRun]],
    ]);
  });

  it('reads one row per run, not one per turn event, for a long session', async () => {
    for (let index = 0; index < 120; index += 1) {
      await insertTurnEvent(db, {
        id: `event-long-${index}`,
        sessionId,
        agentId: index % 2 === 0 ? agentId : otherAgentId,
        event: {
          kind: 'assistant_text',
          runId: brandId<ProviderRunId>({ value: `run-${index % 3}` }),
          delta: 'x'.repeat(2_000),
          at,
        },
      });
    }
    let rowsRead = 0;
    const counting: Database = {
      ...db,
      select: async <T>(sql: string, params?: ReadonlyArray<unknown>) => {
        const result = await db.select<T>(sql, params);
        rowsRead += result.length;
        return result;
      },
    };

    const runs = await listAgentRunIdsForSession(counting, sessionId);

    expect(rowsRead).toBe(6);
    expect(runs.get(agentId)).toHaveLength(3);
    expect(runs.get(otherAgentId)).toHaveLength(3);
  });
});
