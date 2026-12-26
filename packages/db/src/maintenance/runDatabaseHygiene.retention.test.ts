import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { runDatabaseHygiene } from './runDatabaseHygiene';
import { HANDOFF_PROMPT_BATCH_ROWS } from './retention';
import { UNUSED_HANDOFF_PROMPT_ROWIDS } from './unusedHandoffPromptRowids';

const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;
const OLD = NOW - 60 * DAY_MS;
const RECENT = NOW - 2 * DAY_MS;

const count = async ({ db, table }: { readonly db: Database; readonly table: string }) => {
  const rows = await db.select<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return rows[0]?.n ?? 0;
};

type PlanRow = {
  readonly detail: string;
};

type PromptParams = {
  readonly db: Database;
  readonly total: number;
};

const seedUnusedPrompts = async ({ db, total }: PromptParams): Promise<void> => {
  await db.transaction({
    statements: Array.from({ length: total }, (_, index) => ({
      sql: 'INSERT INTO handoff_prompts (hash, text) VALUES (?, ?)',
      params: [`unused-${index}`, `System prompt ${index} for payments-api`],
    })),
  });
};

const seed = async ({ db }: { readonly db: Database }): Promise<void> => {
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
     VALUES ('workspace-1', 'Harborline', 'harborline', ?, ?)`,
    [OLD, OLD],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
     VALUES ('session-1', 'workspace-1', 'Settle the ledger', 'idle', ?, ?)`,
    [OLD, OLD],
  );
  await db.execute(
    `INSERT INTO agents (id, session_id, ordinal, name, status)
     VALUES ('agent-1', 'session-1', 0, 'Lead', 'completed'),
            ('agent-2', 'session-1', 1, 'Scout', 'completed')`,
  );
  await db.execute(
    `INSERT INTO provider_runs (id, session_id, provider, model, status_kind, status_payload, created_at)
     VALUES ('run-old', 'session-1', 'anthropic', 'model', 'succeeded', '{}', ?),
            ('run-new', 'session-1', 'anthropic', 'model', 'succeeded', '{}', ?)`,
    [OLD, RECENT],
  );
};

const seedTelemetryAndSpans = async ({ db }: { readonly db: Database }): Promise<void> => {
  await db.execute(
    `INSERT INTO telemetry_records (id, run_id, session_id, provider, model, input_tokens, output_tokens, estimated_cost_usd, recorded_at)
     VALUES ('t-old', 'run-old', 'session-1', 'anthropic', 'model', 1, 1, 0.5, ?),
            ('t-new', 'run-new', 'session-1', 'anthropic', 'model', 1, 1, 0.5, ?)`,
    [OLD, RECENT],
  );
  await db.execute(
    `INSERT INTO agent_turn_spans (run_id, agent_id, session_id, workspace_id, step_role, provider, model, started_at, ended_at, end_reason)
     VALUES ('run-old', 'agent-1', 'session-1', 'workspace-1', 'lead', 'anthropic', 'model', ?, ?, 'succeeded'),
            ('run-new', 'agent-1', 'session-1', 'workspace-1', 'lead', 'anthropic', 'model', ?, ?, 'succeeded')`,
    [OLD, OLD, RECENT, RECENT],
  );
};

const seedAutoTree = async ({
  db,
  id,
  agentId,
  phase,
}: {
  readonly db: Database;
  readonly id: string;
  readonly agentId: string;
  readonly phase: string;
}): Promise<void> => {
  await db.execute(
    `INSERT INTO auto_trees (id, root_agent_id, session_id, phase, created_at, updated_at, hard_deadline_at)
     VALUES (?, ?, 'session-1', ?, ?, ?, ?)`,
    [id, agentId, phase, OLD, OLD, NOW],
  );
  await db.execute(
    `INSERT INTO auto_outbox (id, tree_id, generation, kind, join_key, payload_json, state, created_at)
     VALUES (?, ?, 1, 'results', 'old-settled', '{}', 'accepted', ?),
            (?, ?, 1, 'results', 'old-pending', '{}', 'pending', ?),
            (?, ?, 1, 'results', 'recent-settled', '{}', 'dropped', ?)`,
    [`${id}-o1`, id, OLD, `${id}-o2`, id, OLD, `${id}-o3`, id, RECENT],
  );
  await db.execute(
    `INSERT INTO auto_reservations (id, tree_id, owner_kind, owner_id, reserved_usd, state, actual_usd, cost_known, created_at, updated_at)
     VALUES (?, ?, 'aux', 'a', 1, 'reconciled', 1, 1, ?, ?),
            (?, ?, 'aux', 'b', 1, 'reserved', NULL, NULL, ?, ?),
            (?, ?, 'aux', 'c', 1, 'released', NULL, NULL, ?, ?)`,
    [`${id}-r1`, id, OLD, OLD, `${id}-r2`, id, OLD, OLD, `${id}-r3`, id, RECENT, RECENT],
  );
};

describe('database retention', () => {
  it('never prunes spend or turn spans by age', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await seedTelemetryAndSpans({ db });

    await runDatabaseHygiene({ db, now: NOW });

    expect(await db.select('SELECT id FROM telemetry_records ORDER BY id')).toEqual([
      { id: 't-new' },
      { id: 't-old' },
    ]);
    expect(await db.select('SELECT run_id FROM agent_turn_spans ORDER BY run_id')).toEqual([
      { run_id: 'run-new' },
      { run_id: 'run-old' },
    ]);
  });

  it('prunes settled Auto rows of a finished tree by age and keeps what it spent', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await seedAutoTree({ db, id: 'tree-done', agentId: 'agent-1', phase: 'finished' });
    await seedAutoTree({ db, id: 'tree-live', agentId: 'agent-2', phase: 'waiting' });

    const result = await runDatabaseHygiene({ db, now: NOW });

    expect(result.settledAutoRowsDeleted).toBe(1);
    expect(await db.select('SELECT id FROM auto_outbox ORDER BY id')).toEqual([
      { id: 'tree-done-o2' },
      { id: 'tree-done-o3' },
      { id: 'tree-live-o1' },
      { id: 'tree-live-o2' },
      { id: 'tree-live-o3' },
    ]);
    expect(await db.select('SELECT id FROM auto_reservations ORDER BY id')).toEqual([
      { id: 'tree-done-r1' },
      { id: 'tree-done-r2' },
      { id: 'tree-done-r3' },
      { id: 'tree-live-r1' },
      { id: 'tree-live-r2' },
      { id: 'tree-live-r3' },
    ]);
  });

  it('prunes an old released reservation of a finished tree and nothing that was spent', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await seedAutoTree({ db, id: 'tree-done', agentId: 'agent-1', phase: 'finished' });
    await seedAutoTree({ db, id: 'tree-live', agentId: 'agent-2', phase: 'waiting' });
    await db.execute(
      "UPDATE auto_reservations SET updated_at = ? WHERE id IN ('tree-done-r3', 'tree-live-r3')",
      [OLD],
    );

    await runDatabaseHygiene({ db, now: NOW });

    expect(await db.select('SELECT id FROM auto_reservations ORDER BY id')).toEqual([
      { id: 'tree-done-r1' },
      { id: 'tree-done-r2' },
      { id: 'tree-live-r1' },
      { id: 'tree-live-r2' },
      { id: 'tree-live-r3' },
    ]);
  });

  it('never removes what a session still owns by age', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await db.execute(
      `INSERT INTO messages (id, session_id, agent_id, role, content, created_at)
       VALUES ('message-old', 'session-1', 'agent-1', 'user', 'Settle it', ?)`,
      [OLD],
    );
    await db.execute(
      `INSERT INTO session_decisions (id, session_id, number, text, status, author, created_at, updated_at)
       VALUES ('decision-old', 'session-1', 1, 'Round once', 'active', 'user', ?, ?)`,
      [OLD, OLD],
    );
    await db.execute(
      `INSERT INTO agent_handoffs (agent_id, sender_json, ask, sections_json, sent_message, provider, created_at)
       VALUES ('agent-1', '{"kind":"you"}', 'Settle it', '[]', 'Settle it', 'codex', ?)`,
      [OLD],
    );

    await runDatabaseHygiene({ db, now: NOW });

    expect(await count({ db, table: 'messages' })).toBe(1);
    expect(await count({ db, table: 'session_decisions' })).toBe(1);
    expect(await count({ db, table: 'agent_handoffs' })).toBe(1);

    await db.execute("DELETE FROM sessions WHERE id = 'session-1'");

    expect(await count({ db, table: 'messages' })).toBe(0);
    expect(await count({ db, table: 'session_decisions' })).toBe(0);
    expect(await count({ db, table: 'agent_handoffs' })).toBe(0);
  });

  it('drops a handoff prompt only when no handoff points to it', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await db.execute(
      `INSERT INTO handoff_prompts (hash, text)
       VALUES ('shared', 'System prompt for ledger-core'), ('lonely', 'System prompt for notify-relay')`,
    );
    await db.execute(
      `INSERT INTO agent_handoffs (agent_id, sender_json, ask, sections_json, sent_system_hash, sent_message, provider, created_at)
       VALUES ('agent-1', '{"kind":"you"}', 'Settle it', '[]', 'shared', 'Settle it', 'codex', ?),
              ('agent-2', '{"kind":"you"}', 'Scout it', '[]', 'shared', 'Scout it', 'codex', ?)`,
      [RECENT, RECENT],
    );

    const first = await runDatabaseHygiene({ db, now: NOW });

    expect(first.handoffPromptsDeleted).toBe(1);
    expect(await db.select('SELECT hash FROM handoff_prompts')).toEqual([{ hash: 'shared' }]);

    await db.execute("DELETE FROM agents WHERE id = 'agent-1'");
    expect((await runDatabaseHygiene({ db, now: NOW })).handoffPromptsDeleted).toBe(0);

    await db.execute("DELETE FROM agents WHERE id = 'agent-2'");
    expect((await runDatabaseHygiene({ db, now: NOW })).handoffPromptsDeleted).toBe(1);
    expect(await count({ db, table: 'handoff_prompts' })).toBe(0);
  });

  it('drops a handoff prompt that has no hash of its own', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await db.execute(
      `INSERT INTO handoff_prompts (hash, text)
       VALUES (NULL, 'System prompt for payments-api'), ('shared', 'System prompt for ledger-core')`,
    );
    await db.execute(
      `INSERT INTO agent_handoffs (agent_id, sender_json, ask, sections_json, sent_system_hash, sent_message, provider, created_at)
       VALUES ('agent-1', '{"kind":"you"}', 'Settle it', '[]', 'shared', 'Settle it', 'codex', ?)`,
      [RECENT],
    );

    const result = await runDatabaseHygiene({ db, now: NOW });

    expect(result.handoffPromptsDeleted).toBe(1);
    expect(await db.select('SELECT hash FROM handoff_prompts')).toEqual([{ hash: 'shared' }]);
  });

  it('reads the handoff list once instead of once per prompt', async () => {
    const db = await makeMigratedTestDatabase();

    const plan = await db.select<PlanRow>(`EXPLAIN QUERY PLAN ${UNUSED_HANDOFF_PROMPT_ROWIDS}`, [
      HANDOFF_PROMPT_BATCH_ROWS,
    ]);
    const details = plan.map((row) => row.detail);

    expect(details.some((detail) => detail.startsWith('LIST SUBQUERY'))).toBe(true);
    expect(details.some((detail) => detail.includes('CORRELATED'))).toBe(false);
  });

  it('drops unused handoff prompts in small batches', async () => {
    const db = await makeMigratedTestDatabase();
    await seed({ db });
    await seedUnusedPrompts({ db, total: HANDOFF_PROMPT_BATCH_ROWS * 2 + 3 });
    const batches: Array<number> = [];
    const execute = db.execute.bind(db);
    db.execute = async (sql, params) => {
      const result = await execute(sql, params);
      if (sql.startsWith('DELETE FROM handoff_prompts')) {
        batches.push(result.rowsAffected);
      }
      return result;
    };

    const result = await runDatabaseHygiene({ db, now: NOW });

    expect(result.handoffPromptsDeleted).toBe(HANDOFF_PROMPT_BATCH_ROWS * 2 + 3);
    expect(batches).toEqual([HANDOFF_PROMPT_BATCH_ROWS, HANDOFF_PROMPT_BATCH_ROWS, 3]);
    expect(await count({ db, table: 'handoff_prompts' })).toBe(0);
  });
});
