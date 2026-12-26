import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { brandId, type AutoTreeId, type SessionId, type WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';
import { readAutoTreeSpend } from '../queries/auto-reservations';
import { listDormantSessionTelemetry } from '../queries/dormant-telemetry';
import { getImpactOverview } from '../queries/impact';
import { purgeSessionForDelete } from '../queries/session';
import {
  listTelemetryForSession,
  summarizeSessionTelemetry,
  summarizeWorkspaceProviderTelemetry,
  summarizeWorkspaceTelemetry,
} from '../queries/telemetry';
import { getTurnRoleInsight } from '../queries/turn-role-insight';
import { listWorkspaceWorkflowRuns } from '../queries/workflow-run-history';
import { addImpactSession, addImpactTelemetry, seedImpactDb } from '../test-helpers/impact-seeds';
import { runDatabaseHygiene } from './runDatabaseHygiene';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const SESSION = brandId<SessionId>({ value: 's-ledger' });
const TREE = brandId<AutoTreeId>({ value: 'tree-export' });
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 0, 15, 12, 0, 0);
const OLD = NOW - 60 * DAY_MS;
const RECENT = NOW - 2 * DAY_MS;

const BUDGET_RS = fileURLToPath(
  new URL('../../../../apps/desktop/src-tauri/src/budget.rs', import.meta.url),
);

type DbParams = {
  readonly db: Database;
};

const seedSpend = async (): Promise<Database> => {
  const db = await seedImpactDb({ workspaceIds: [WORKSPACE], at: OLD });
  await addImpactSession({
    db,
    seed: { id: SESSION, workspaceId: WORKSPACE, createdAt: OLD, lastActivityAt: RECENT },
  });
  await addImpactTelemetry({
    db,
    seed: { id: 't-old', runId: 'r-old', sessionId: SESSION, at: OLD, cost: 18 },
  });
  await addImpactTelemetry({
    db,
    seed: { id: 't-new', runId: 'r-new', sessionId: SESSION, at: RECENT, cost: 0.5 },
  });
  return db;
};

const seedRunSpend = async (): Promise<Database> => {
  const db = await seedSpend();
  await db.execute(
    `INSERT INTO workflows (id, workspace_id, name, created_at, updated_at)
     VALUES ('wf-export', ?, 'Speed up the export', ?, ?)`,
    [WORKSPACE, OLD, OLD],
  );
  await db.execute(
    `INSERT INTO session_workflows (workflow_run_id, session_id, workflow_id, ordinal, created_at)
     VALUES ('run-plan', ?, 'wf-export', 0, ?)`,
    [SESSION, OLD],
  );
  await db.execute(
    `INSERT INTO agents (id, session_id, ordinal, name, status, workflow_run_id, provider_run_id)
     VALUES ('a-builder', ?, 0, 'Builder', 'completed', 'run-plan', 'r-new'),
            ('a-lead', ?, 1, 'Lead', 'completed', NULL, NULL)`,
    [SESSION, SESSION],
  );
  for (const { runId, at, cost } of [
    { runId: 'r-old', at: OLD, cost: 18 },
    { runId: 'r-new', at: RECENT, cost: 0.5 },
    { runId: 'r-uncosted', at: OLD, cost: null },
  ]) {
    await db.execute(
      `INSERT INTO agent_turn_spans
         (run_id, agent_id, session_id, workspace_id, workflow_run_id, step_role, provider, model,
          started_at, ended_at, end_reason, cost_usd)
       VALUES (?, 'a-builder', ?, ?, 'run-plan', 'implementer', 'anthropic', 'opus', ?, ?,
               'succeeded', ?)`,
      [runId, SESSION, WORKSPACE, at, at, cost],
    );
  }
  await db.execute(
    `INSERT INTO auto_trees
       (id, root_agent_id, session_id, phase, cap_usd, created_at, updated_at, hard_deadline_at)
     VALUES ('tree-export', 'a-lead', ?, 'finished', 20, ?, ?, ?)`,
    [SESSION, OLD, OLD, OLD],
  );
  await db.execute(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)`, [
    `runs.routes.${SESSION}`,
    JSON.stringify({ 'a-lead': { shape: 'lead', workflowId: 'wf-export' } }),
    OLD,
  ]);
  await db.execute(
    `INSERT INTO auto_reservations
       (id, tree_id, owner_kind, owner_id, reserved_usd, state, actual_usd, cost_known,
        created_at, updated_at)
     VALUES ('hold-spent', 'tree-export', 'aux', 'a', 5, 'reconciled', 4, 1, ?, ?),
            ('hold-released', 'tree-export', 'aux', 'b', 5, 'released', NULL, NULL, ?, ?)`,
    [OLD, OLD, OLD, OLD],
  );
  return db;
};

const sessionLimitSpend = async ({ db }: DbParams): Promise<number | undefined> => {
  const query = readFileSync(BUDGET_RS, 'utf8').match(
    /"SELECT (COALESCE\(SUM\(estimated_cost_usd\), 0\)) (FROM telemetry_records WHERE session_id = )\?1"/,
  );
  expect(query).not.toBeNull();
  const rows = await db.select<{ readonly spent: number }>(
    `SELECT ${query?.[1]} AS spent ${query?.[2]} ?`,
    [SESSION],
  );
  return rows[0]?.spent;
};

const spendTotals = async ({ db }: DbParams) => {
  const [overview, session, workspace, providers, limit] = await Promise.all([
    getImpactOverview({ db, workspaceId: WORKSPACE, sinceMs: null }),
    summarizeSessionTelemetry(db, SESSION),
    summarizeWorkspaceTelemetry(db, WORKSPACE),
    summarizeWorkspaceProviderTelemetry(db, WORKSPACE),
    sessionLimitSpend({ db }),
  ]);
  return {
    impact: overview.spendUsd,
    session: session.estimatedCostUsd,
    workspace: workspace.estimatedCostUsd,
    providers: providers.map((row) => row.estimatedCostUsd),
    limit,
  };
};

const COMPLETE = { impact: 18.5, session: 18.5, workspace: 18.5, providers: [18.5], limit: 18.5 };

type FailingParams = DbParams & {
  readonly writesBeforeFailure: number;
};

const failingAfter = ({ db, writesBeforeFailure }: FailingParams): Database => {
  let writes = 0;
  return {
    exec: (sql) => db.exec(sql),
    select: (sql, params) => db.select(sql, params),
    transaction: (params) => db.transaction(params),
    execute: async (sql, params) => {
      if (writes === writesBeforeFailure) {
        throw new Error('database is closed');
      }
      writes += 1;
      return db.execute(sql, params);
    },
  };
};

const countHygieneWrites = async (): Promise<number> => {
  const db = await seedSpend();
  let writes = 0;
  await runDatabaseHygiene({
    db: {
      exec: (sql) => db.exec(sql),
      select: (sql, params) => db.select(sql, params),
      transaction: (params) => db.transaction(params),
      execute: async (sql, params) => {
        writes += 1;
        return db.execute(sql, params);
      },
    },
    now: NOW,
  });
  return writes;
};

describe('spend history after the boot cleanup', () => {
  it('counts spend older than 35 days in every total and in the session limit', async () => {
    const db = await seedSpend();
    expect(await spendTotals({ db })).toEqual(COMPLETE);

    await runDatabaseHygiene({ db, now: NOW });

    expect(await spendTotals({ db })).toEqual(COMPLETE);
  });

  it('counts it once when the cleanup runs again on later days', async () => {
    const db = await seedSpend();

    await runDatabaseHygiene({ db, now: NOW });
    await runDatabaseHygiene({ db, now: NOW });
    await runDatabaseHygiene({ db, now: NOW + 400 * DAY_MS });

    expect(await spendTotals({ db })).toEqual(COMPLETE);
  });

  it('counts it once when the cleanup stops at any write and runs again', async () => {
    const totalWrites = await countHygieneWrites();
    expect(totalWrites).toBeGreaterThan(5);

    for (let writes = 0; writes < totalWrites; writes += 1) {
      const db = await seedSpend();
      await expect(
        runDatabaseHygiene({ db: failingAfter({ db, writesBeforeFailure: writes }), now: NOW }),
      ).rejects.toThrow('database is closed');
      expect(await spendTotals({ db })).toEqual(COMPLETE);

      await runDatabaseHygiene({ db, now: NOW });
      expect(await spendTotals({ db })).toEqual(COMPLETE);
    }
  });

  it('keeps the old spend of a deleted session', async () => {
    const db = await seedSpend();
    await purgeSessionForDelete({ db, id: SESSION });

    await runDatabaseHygiene({ db, now: NOW });

    const overview = await getImpactOverview({ db, workspaceId: WORKSPACE, sinceMs: null });
    const dormant = await listDormantSessionTelemetry({ db, workspaceId: WORKSPACE });
    expect(overview.spendUsd).toBe(18.5);
    expect(overview.firstSpendAtMs).toBe(OLD);
    expect(overview.spendSessions[0]).toMatchObject({ sessionId: SESSION, isDeleted: true });
    expect(dormant.map((entry) => entry.record.estimatedCostUsd)).toEqual([18, 0.5]);
  });

  it('keeps an old turn with an unknown cost as its own record, never folded into a total', async () => {
    const db = await seedSpend();
    await addImpactTelemetry({
      db,
      seed: { id: 't-unpriced', runId: 'r-unpriced', sessionId: SESSION, at: OLD + 1, cost: 0 },
    });
    const before = await listTelemetryForSession(db, SESSION);

    await runDatabaseHygiene({ db, now: NOW });

    expect(await listTelemetryForSession(db, SESSION)).toEqual(before);
    expect((await summarizeSessionTelemetry(db, SESSION)).recordCount).toBe(3);
  });

  it('keeps the exact time of old spend, so a day never moves across a time zone', async () => {
    const db = await seedSpend();
    const localMidnight = Date.parse('2026-10-25T00:00:00+02:00');
    for (const [index, at] of [localMidnight - 1, localMidnight, localMidnight + 1].entries()) {
      await addImpactTelemetry({
        db,
        seed: { id: `t-edge-${index}`, runId: `r-${index}`, sessionId: SESSION, at, cost: 1 },
      });
    }

    await runDatabaseHygiene({ db, now: NOW });

    const sinceMidnight = await getImpactOverview({
      db,
      workspaceId: WORKSPACE,
      sinceMs: localMidnight,
    });
    const sinceBefore = await getImpactOverview({
      db,
      workspaceId: WORKSPACE,
      sinceMs: localMidnight - 1,
    });
    expect(sinceMidnight.spendUsd).toBe(20.5);
    expect(sinceBefore.spendUsd).toBe(21.5);
  });

  it('keeps what an old workflow run, an old Lead run and each role cost', async () => {
    const db = await seedRunSpend();
    const read = async () => ({
      runs: await listWorkspaceWorkflowRuns({ db, workspaceId: WORKSPACE }),
      roles: await getTurnRoleInsight({ db, workspaceId: WORKSPACE, sinceMs: null }),
      tree: await readAutoTreeSpend({ db, treeId: TREE }),
    });
    const before = await read();

    await runDatabaseHygiene({ db, now: NOW });

    const after = await read();
    expect(after).toEqual(before);
    expect(after.runs.map((run) => run.costUsd).sort((left, right) => right - left)).toEqual([
      18.5, 4,
    ]);
    expect(after.roles).toMatchObject({
      turns: 3,
      firstTurnAtMs: OLD,
      pricedTurns: 2,
      costUsd: 18.5,
    });
  });
});
