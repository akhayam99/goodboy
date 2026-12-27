import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type AgentId, type ProviderRunId, type SessionId } from '@goodboy/types';
import type { Database } from '../client';
import { liveTestRuns, makeMigratedTestDatabase } from '../test-helpers/test-db';
import { getAgentById, listAgentsForSessions, listLiveChildAgents } from './agent';
import { listAgentSummariesForSessions } from './agent-summary';
import { stopGhostAgent, stopGhostAgents } from './turn-admission';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });
const CHILD = brandId<AgentId>({ value: 'child' });
const RUN_ID = 'run-child';
const ENDED_MS = 1_800_000_000_000;
const LATER_MS = ENDED_MS + 29_000;

type Outcome = 'completed' | 'blocked' | 'failed' | 'stopped' | 'timed_out';

type ChildParams = {
  readonly status: 'running' | 'stopped';
  readonly stoppedBy?: 'app' | 'auto' | 'you';
  readonly stoppedMs?: number;
  readonly runId?: string;
};

type AttemptParams = {
  readonly outcome: Outcome;
  readonly reason?: string;
};

describe('how a run ended decides what its agent says', () => {
  let db: Database;

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w1', 'Harborline', 'harborline', 1, 1)",
    );
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, 'w1', 'Reconcile the ledger', 'idle', 1, 1)",
      [SESSION_ID],
    );
    await db.execute(
      "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES ('lead', ?, 0, 'lead', 'completed')",
      [SESSION_ID],
    );
  });

  const seedChild = async ({
    status,
    stoppedBy,
    stoppedMs,
    runId = RUN_ID,
  }: ChildParams): Promise<void> => {
    await db.execute(
      `INSERT INTO agents
         (id, session_id, ordinal, name, status, provider_run_id, parent_agent_id, stopped_by, stopped_at)
       VALUES (?, ?, 1, 'scout', ?, ?, 'lead', ?, ?)`,
      [CHILD, SESSION_ID, status, runId, stoppedBy ?? null, stoppedMs ?? null],
    );
  };

  const seedAttempt = async ({ outcome, reason }: AttemptParams): Promise<void> => {
    await db.execute(
      `INSERT INTO auto_trees (id, root_agent_id, session_id, cap_usd, created_at, updated_at, hard_deadline_at)
       VALUES ('tree-1', 'lead', ?, 5, 1, 1, 9)`,
      [SESSION_ID],
    );
    await db.execute(
      `INSERT INTO auto_delegations
         (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
          first_attempt_id, role, request_json, target_json, routing_json, state, deadline_at, created_at)
       VALUES ('delegation-1', 'tree-1', 1, 'request-1', 'hash', 'batch-1', 0, ?, 'attempt-1',
               'scout', '{}', '{}', '{}', 'running', 9, 1)`,
      [CHILD],
    );
    await db.execute(
      `INSERT INTO auto_attempts
         (id, delegation_id, tree_id, generation, ordinal, state, outcome, run_id, started_at, ended_at, end_reason)
       VALUES ('attempt-1', 'delegation-1', 'tree-1', 1, 1, 'ended', ?, ?, 1, ?, ?)`,
      [outcome, RUN_ID, ENDED_MS, reason ?? null],
    );
  };

  const readEverywhere = async () => {
    const [full] = (await listAgentsForSessions(db, [SESSION_ID]))
      .get(SESSION_ID)!
      .filter((agent) => agent.id === CHILD);
    const [light] = (await listAgentSummariesForSessions({ db, sessionIds: [SESSION_ID] })).filter(
      (agent) => agent.id === CHILD,
    );
    const [child] = await listLiveChildAgents(db, brandId<AgentId>({ value: 'lead' }));
    return [full, light, child, await getAgentById(db, CHILD)];
  };

  it('reads an old row that delivered its work as completed, in every reader', async () => {
    await seedChild({ status: 'stopped', stoppedBy: 'app', stoppedMs: LATER_MS });
    await seedAttempt({ outcome: 'completed' });

    for (const agent of await readEverywhere()) {
      expect(agent).toMatchObject({
        status: 'completed',
        lastFinishedAt: new Date(ENDED_MS).toISOString(),
      });
      expect(agent).not.toHaveProperty('stoppedBy');
      expect(agent).not.toHaveProperty('stoppedAt');
    }
  });

  it('keeps a stop by the Lead that came before the work ended', async () => {
    await seedChild({ status: 'stopped', stoppedBy: 'auto', stoppedMs: ENDED_MS - 1 });
    await seedAttempt({ outcome: 'completed' });

    for (const agent of await readEverywhere()) {
      expect(agent).toMatchObject({ status: 'stopped', stoppedBy: 'auto' });
    }
  });

  it('never reads as done an agent the Lead did not take as done, and says it was blocked', async () => {
    await seedChild({ status: 'stopped', stoppedBy: 'app', stoppedMs: LATER_MS });
    await seedAttempt({ outcome: 'blocked', reason: 'needs_user' });

    for (const agent of await readEverywhere()) {
      expect(agent).toMatchObject({ status: 'stopped', stoppedBy: 'blocked' });
    }
  });

  it.each(['failed', 'stopped', 'timed_out'] as const)(
    'keeps who stopped an agent whose run ended %s',
    async (outcome) => {
      await seedChild({ status: 'stopped', stoppedBy: 'you', stoppedMs: LATER_MS });
      await seedAttempt({ outcome });

      for (const agent of await readEverywhere()) {
        expect(agent).toMatchObject({ status: 'stopped', stoppedBy: 'you' });
      }
    },
  );

  it('keeps a later run that a restart cut, whatever the run before delivered', async () => {
    await seedChild({
      status: 'stopped',
      stoppedBy: 'app',
      stoppedMs: LATER_MS,
      runId: 'run-later',
    });
    await seedAttempt({ outcome: 'completed' });

    for (const agent of await readEverywhere()) {
      expect(agent).toMatchObject({ status: 'stopped', stoppedBy: 'app' });
    }
  });

  const storedRow = async () =>
    (
      await db.select<Record<string, unknown>>(
        'SELECT status, stopped_by, stopped_at, last_finished_at FROM agents WHERE id = ?',
        [CHILD],
      )
    )[0];

  const stopOne = () =>
    stopGhostAgent({
      db,
      agentId: CHILD,
      runId: brandId<ProviderRunId>({ value: RUN_ID }),
      launchId: 'launch-now',
      nowMs: LATER_MS,
      hasCancelledRun: false,
    });

  const stopAll = () =>
    stopGhostAgents({ db, keepRunIds: [], launchId: 'launch-now', nowMs: LATER_MS });

  it.each([
    ['one row', stopOne],
    ['every row', stopAll],
  ] as const)('closes a delivered run as completed when it cleans %s', async (_name, clean) => {
    liveTestRuns.clear();
    await seedChild({ status: 'running' });
    await seedAttempt({ outcome: 'completed' });

    await clean();

    expect(await storedRow()).toEqual({
      status: 'completed',
      stopped_by: null,
      stopped_at: null,
      last_finished_at: ENDED_MS,
    });
  });

  it.each([
    ['one row', stopOne],
    ['every row', stopAll],
  ] as const)('stops a blocked run when it cleans %s, never completes it', async (_name, clean) => {
    liveTestRuns.clear();
    await seedChild({ status: 'running' });
    await seedAttempt({ outcome: 'blocked' });

    await clean();

    expect(await storedRow()).toMatchObject({ status: 'stopped', stopped_by: 'app' });
  });
});
