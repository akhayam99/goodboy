import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';
import { seedImpactDb } from '../test-helpers/impact-seeds';
import { listWorkspaceTrace } from './workspace-trace';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const NOW = Date.UTC(2026, 9, 5, 9, 0);
const HOUR = 3_600_000;
const SINCE = NOW - 12 * HOUR;
const SESSIONS = 500;

type SessionSeed = {
  readonly id: string;
  readonly workspaceId?: string;
  readonly deletedAt?: number | null;
};

type EventSeed = {
  readonly id: string;
  readonly sessionId: string;
  readonly kind: string;
  readonly at: number;
  readonly payload: string | null;
};

type AgentSeed = {
  readonly id: string;
  readonly status: string;
  readonly at: number;
  readonly parentId?: string | null;
};

let db: Database;

const addSession = async ({
  id,
  workspaceId = HARBORLINE,
  deletedAt = null,
}: SessionSeed): Promise<void> => {
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, 'idle', ?, ?, ?)`,
    [id, workspaceId, `Goal of ${id}`, NOW, NOW, deletedAt],
  );
};

const addEvent = async ({ id, sessionId, kind, at, payload }: EventSeed): Promise<void> => {
  await db.execute(
    'INSERT INTO session_events (id, session_id, kind, payload_json, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, sessionId, kind, payload, at],
  );
};

const addAgent = async ({ id, status, at, parentId = null }: AgentSeed): Promise<void> => {
  await db.execute(
    `INSERT INTO agents (id, session_id, ordinal, name, status, last_finished_at, parent_agent_id)
     VALUES (?, 's-ledger', 0, ?, ?, ?, ?)`,
    [id, `Agent ${id}`, status, at, parentId],
  );
};

const payloadOf = (number: number): string =>
  JSON.stringify({ number, title: `Change ${number}`, repository: 'harborline/ledger-core' });

beforeEach(async () => {
  db = await seedImpactDb({ workspaceIds: [HARBORLINE, NORTHWIND], at: NOW - 400 * 24 * HOUR });
});

describe('listWorkspaceTrace', () => {
  it('reads what happened in one workspace since a time, newest first', async () => {
    await addSession({ id: 's-ledger' });
    await addSession({ id: 's-northwind', workspaceId: NORTHWIND });
    await addSession({ id: 's-gone', deletedAt: NOW });
    const at = NOW - HOUR;
    await addEvent({
      id: 'e1',
      sessionId: 's-ledger',
      kind: 'pr_created',
      at,
      payload: payloadOf(61),
    });
    await addEvent({
      id: 'e2',
      sessionId: 's-ledger',
      kind: 'pr_created',
      at: SINCE - 1,
      payload: payloadOf(60),
    });
    await addEvent({
      id: 'e3',
      sessionId: 's-northwind',
      kind: 'pr_merged',
      at,
      payload: payloadOf(7),
    });
    await addEvent({ id: 'e4', sessionId: 's-gone', kind: 'pr_merged', at, payload: payloadOf(8) });
    await addEvent({
      id: 'e5',
      sessionId: 's-ledger',
      kind: 'branch_created',
      at,
      payload: payloadOf(9),
    });
    await addEvent({ id: 'e6', sessionId: 's-ledger', kind: 'pr_closed', at, payload: null });
    await db.execute(
      `INSERT INTO session_worktrees (id, session_id, worktree_path, branch, parallel_index, created_at)
       VALUES ('m1', 's-ledger', '/tmp/m1', 'hl/ledger', 0, ?)`,
      [NOW],
    );
    await db.execute(
      `INSERT INTO mount_pr_links
         (id, mount_id, provider, host, repo_slug, pr_number, head_branch, url, state,
          snapshot_json, merged_at, last_observed_at, created_at, updated_at)
       VALUES ('l1', 'm1', 'gitlab', 'gitlab.com', 'harborline/ledger-core', 318, 'hl/ledger',
               'https://gitlab.com/harborline/ledger-core/-/merge_requests/318', 'merged',
               '{"title":"Credit every event once"}', ?, ?, ?, ?)`,
      [NOW - 2 * HOUR, NOW, NOW, NOW],
    );

    const trace = await listWorkspaceTrace({ db, workspaceId: HARBORLINE, sinceMs: SINCE });

    expect(trace).toMatchObject([
      { kind: 'request', step: 'opened', number: 61, title: 'Change 61', isGitlab: false },
      {
        kind: 'request',
        step: 'merged',
        number: 318,
        title: 'Credit every event once',
        repository: 'harborline/ledger-core',
        goal: 'Goal of s-ledger',
        isGitlab: true,
      },
    ]);
  });

  it('reads a run that failed and stayed failed, never a child of a run', async () => {
    await addSession({ id: 's-ledger' });
    await addAgent({ id: 'a-failed', status: 'failed', at: NOW - HOUR });
    await addAgent({ id: 'a-child', status: 'failed', at: NOW - HOUR, parentId: 'a-failed' });
    await addAgent({ id: 'a-done', status: 'completed', at: NOW - HOUR });
    await addAgent({ id: 'a-old', status: 'failed', at: SINCE - 1 });

    const trace = await listWorkspaceTrace({ db, workspaceId: HARBORLINE, sinceMs: SINCE });

    expect(trace).toMatchObject([
      { kind: 'stopped', agentId: 'a-failed', title: 'Agent a-failed' },
    ]);
  });

  it('stops at its limit and searches every table by an index with 500 sessions', async () => {
    await db.execute(
      `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < ? - 1)
       INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       SELECT 's-' || i, ?, 'Batch ' || i, 'idle', ?, ? FROM n`,
      [SESSIONS, HARBORLINE, NOW, NOW],
    );
    await db.execute(
      `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 20000 - 1)
       INSERT INTO session_events (id, session_id, kind, payload_json, created_at)
       SELECT 'e-' || i, 's-' || (i % ${SESSIONS}), 'pr_created',
              '{"number":' || (i + 1) || ',"title":"Batch"}', ? - i * 1000 FROM n`,
      [NOW],
    );
    const statements: Array<{ sql: string; params: ReadonlyArray<unknown> }> = [];
    const recording: Database = {
      ...db,
      select: async <T>(sql: string, params: ReadonlyArray<unknown> = []) => {
        statements.push({ sql, params });
        return db.select<T>(sql, params);
      },
    };

    const trace = await listWorkspaceTrace({
      db: recording,
      workspaceId: HARBORLINE,
      sinceMs: SINCE,
    });
    const [statement] = statements;
    const plan = await db.select<{ detail: string }>(
      `EXPLAIN QUERY PLAN ${statement?.sql ?? ''}`,
      statement?.params ?? [],
    );

    expect(trace).toHaveLength(200);
    expect(
      plan.map((row) => row.detail).filter((detail) => /^SCAN (?!own\b|\d|CONSTANT)/.test(detail)),
    ).toEqual([]);
  });
});
