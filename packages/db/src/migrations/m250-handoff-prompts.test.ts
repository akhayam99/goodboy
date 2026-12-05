import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { foreignKeyViolations, migrateThrough } from '../test-helpers/migration-rows';

const PROMPT = 'System prompt for ledger-core and payments-api';
const OTHER_PROMPT = 'System prompt for notify-relay';

const seed = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 249 });
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace', 'Harborline', 'harborline', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'workspace', 'Settle', 'idle', 1, 1)",
  );
  for (const [ordinal, system] of [PROMPT, PROMPT, OTHER_PROMPT, null].entries()) {
    await db.execute(
      "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, 'session', ?, 'Step', 'completed')",
      [`agent-${ordinal}`, ordinal],
    );
    await db.execute(
      `INSERT INTO agent_handoffs (agent_id, sender_json, ask, sections_json, sent_system, sent_message, provider, created_at)
       VALUES (?, '{"kind":"you"}', 'Ask', '[]', ?, ?, 'codex', 1)`,
      [`agent-${ordinal}`, system, `Message ${ordinal}`],
    );
  }
  await db.execute(
    "INSERT INTO resolve_session_settings (session_id, parallel_limit, updated_at) VALUES ('session', 4, 1)",
  );
  return db;
};

const promptOf = async ({ db, agentId }: { readonly db: Database; readonly agentId: string }) => {
  const rows = await db.select<{ text: string | null }>(
    `SELECT p.text AS text FROM agent_handoffs h
       LEFT JOIN handoff_prompts p ON p.hash = h.sent_system_hash
      WHERE h.agent_id = ?`,
    [agentId],
  );
  return rows[0]?.text;
};

describe('m250 handoff prompts', () => {
  it('stores each distinct prompt once and keeps every handoff pointing at its own', async () => {
    const db = await seed();

    const result = await migrateThrough({ db, version: 250 });

    expect(result.applied).toEqual([250]);
    expect(await db.select('SELECT text FROM handoff_prompts ORDER BY text')).toEqual([
      { text: PROMPT },
      { text: OTHER_PROMPT },
    ]);
    expect(await promptOf({ db, agentId: 'agent-0' })).toBe(PROMPT);
    expect(await promptOf({ db, agentId: 'agent-1' })).toBe(PROMPT);
    expect(await promptOf({ db, agentId: 'agent-2' })).toBe(OTHER_PROMPT);
    expect(await promptOf({ db, agentId: 'agent-3' })).toBeNull();
    const columns = await db.select<{ name: string }>('PRAGMA table_info(agent_handoffs)');
    expect(columns.map((column) => column.name)).not.toContain('sent_system');
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('drops the unread resolve session settings table', async () => {
    const db = await seed();

    await migrateThrough({ db, version: 250 });

    expect(
      await db.select("SELECT name FROM sqlite_master WHERE name = 'resolve_session_settings'"),
    ).toEqual([]);
  });

  it('leaves the old schema whole when the migration stops halfway, then applies cleanly', async () => {
    const source = await seed();
    let hasFailed = false;
    const flaky: Database = {
      ...source,
      exec: async (sql) => {
        if (sql.includes('DROP TABLE resolve_session_settings') && hasFailed === false) {
          hasFailed = true;
          throw new Error('disk full');
        }
        return source.exec(sql);
      },
      execute: (sql, params) => source.execute(sql, params),
      select: (sql, params) => source.select(sql, params),
    };

    await expect(migrateThrough({ db: flaky, version: 250 })).rejects.toThrow('disk full');

    expect(await source.select('SELECT version FROM schema_version WHERE version = 250')).toEqual(
      [],
    );
    expect(
      await source.select('SELECT COUNT(*) AS n FROM agent_handoffs WHERE sent_system IS NOT NULL'),
    ).toEqual([{ n: 3 }]);
    expect(
      await source.select("SELECT name FROM sqlite_master WHERE name = 'handoff_prompts'"),
    ).toEqual([]);

    await migrateThrough({ db: source, version: 250 });

    expect(await promptOf({ db: source, agentId: 'agent-2' })).toBe(OTHER_PROMPT);
    expect(await source.select('SELECT COUNT(*) AS n FROM handoff_prompts')).toEqual([{ n: 2 }]);
  });
});
