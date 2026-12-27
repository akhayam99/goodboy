import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type LimitContinuation,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { runDatabaseHygiene } from '../maintenance/runDatabaseHygiene';
import { DAY_MS } from '../maintenance/retention';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { purgeAgentForDelete } from './agent';
import {
  claimLimitContinuation,
  deleteAgentLimitContinuations,
  deleteLimitContinuation,
  handBackLimitContinuation,
  listLimitContinuations,
  listLimitContinuationsElsewhere,
  moveLimitContinuation,
  releaseStaleLimitContinuations,
  replaceLimitContinuation,
} from './limit-continuation';
import { archiveSession, purgeSessionForDelete, unarchiveSession } from './session';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const SESSION = brandId<SessionId>({ value: 'session-ledger' });
const AGENT = brandId<AgentId>({ value: 'agent-implementer' });
const RUN = brandId<ProviderRunId>({ value: 'run-stopped' });
const NEXT_RUN = brandId<ProviderRunId>({ value: 'run-next' });
const NOW_MS = 1_800_000_000_000;
const RESET_MS = NOW_MS + 60_000;

const stopped: LimitContinuation = {
  id: RUN,
  agentId: AGENT,
  sessionId: SESSION,
  provider: 'anthropic',
  resetAtMs: RESET_MS,
  state: 'scheduled',
  payload: '{"v":1}',
  automaticStarts: 2,
  updatedAtMs: NOW_MS,
};

let db: Database;

const states = () => db.select('SELECT id, state, automatic_starts FROM limit_continuations');

const list = () => listLimitContinuations({ db, workspaceId: HARBORLINE });

const claim = (launchId: string | null = 'launch-1') =>
  claimLimitContinuation({ db, id: RUN, launchId, nowMs: NOW_MS });

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
     VALUES (?, 'Harborline', 'harborline', 1, 1), (?, 'Northwind', 'northwind', 1, 1)`,
    [HARBORLINE, NORTHWIND],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
     VALUES (?, ?, 'Reconcile the ledger', 'error', 1, 1)`,
    [SESSION, HARBORLINE],
  );
  await db.execute(
    `INSERT INTO agents (id, session_id, ordinal, name, status, provider_run_id)
     VALUES (?, ?, 0, 'implementer', 'failed', ?)`,
    [AGENT, SESSION, RUN],
  );
  await replaceLimitContinuation({ db, continuation: stopped });
});

describe('storing a continuation', () => {
  it('reads back what was written', async () => {
    expect(await list()).toEqual([{ ...stopped, isSuperseded: false, isAgentRunning: false }]);
    expect(await listLimitContinuations({ db, workspaceId: NORTHWIND })).toEqual([]);
  });

  it('keeps only the newest stop of an agent', async () => {
    const isStored = await replaceLimitContinuation({
      db,
      continuation: { ...stopped, id: NEXT_RUN, state: 'offered', automaticStarts: 0 },
    });

    expect(isStored).toBe(true);
    expect(await states()).toEqual([{ id: NEXT_RUN, state: 'offered', automatic_starts: 0 }]);
  });

  it('stores nothing for a session deleted while the turn was failing', async () => {
    await purgeSessionForDelete({ db, id: SESSION });

    expect(await replaceLimitContinuation({ db, continuation: stopped })).toBe(false);
    expect(await states()).toEqual([]);
  });
});

describe('claiming a start', () => {
  it('lets one of two windows start it', async () => {
    const claims = await Promise.all([claim(), claim()]);

    expect(claims.filter((isClaimed) => isClaimed)).toHaveLength(1);
    expect(await states()).toMatchObject([{ state: 'starting' }]);
  });

  it('refuses one that was offered and never scheduled', async () => {
    await moveLimitContinuation({
      db,
      id: RUN,
      from: 'scheduled',
      to: 'offered',
      nowMs: NOW_MS,
    });

    expect(await claim()).toBe(false);
  });

  it.each([
    ['another run took the agent over', "provider_run_id = 'run-by-hand'"],
    ['the agent runs', "status = 'running'"],
    ['the agent was marked done', 'done_at = 5'],
    ['the step was completed by hand', "status = 'completed'"],
    ['the person stopped it', "status = 'stopped', stopped_by = 'you'"],
    ['the agent was deleted', 'deleted_at = 5'],
  ])('refuses once %s', async (_reason, change) => {
    await db.execute(`UPDATE agents SET ${change} WHERE id = ?`, [AGENT]);

    expect(await claim()).toBe(false);
  });

  it('refuses in an archived session and in a deleted one', async () => {
    await db.execute('UPDATE sessions SET archived_at = 5 WHERE id = ?', [SESSION]);
    expect(await claim()).toBe(false);

    await db.execute('UPDATE sessions SET archived_at = NULL, deleted_at = 5 WHERE id = ?', [
      SESSION,
    ]);
    expect(await claim()).toBe(false);
  });

  it('marks a stop somebody continued by hand, and not the run that is still closing', async () => {
    await db.execute("UPDATE agents SET status = 'running' WHERE id = ?", [AGENT]);
    expect(await list()).toMatchObject([{ isSuperseded: false, isAgentRunning: true }]);

    await db.execute("UPDATE agents SET provider_run_id = 'run-by-hand' WHERE id = ?", [AGENT]);
    expect(await list()).toMatchObject([{ isSuperseded: true, isAgentRunning: true }]);
  });

  it('hands an unused claim back with its count', async () => {
    await claim();

    expect(await handBackLimitContinuation({ db, id: RUN })).toBe(true);
    expect(await states()).toEqual([{ id: RUN, state: 'scheduled', automatic_starts: 2 }]);
  });
});

describe('releasing a start that never finished', () => {
  const release = ({
    launchId,
    nowMs,
  }: {
    readonly launchId: string | null;
    readonly nowMs: number;
  }) => releaseStaleLimitContinuations({ db, launchId, nowMs });

  it('offers again a start of an earlier launch, and leaves the one of this launch', async () => {
    await claim('launch-1');

    expect(await release({ launchId: 'launch-1', nowMs: NOW_MS + 1 })).toBe(0);
    expect(await release({ launchId: null, nowMs: NOW_MS + 1 })).toBe(0);
    expect(await release({ launchId: 'launch-2', nowMs: NOW_MS + 1 })).toBe(1);
    expect(await states()).toEqual([{ id: RUN, state: 'offered', automatic_starts: 0 }]);
  });

  it('offers again a start of this launch once it is ten minutes old', async () => {
    await claim('launch-1');

    expect(await release({ launchId: 'launch-1', nowMs: NOW_MS + 11 * 60_000 })).toBe(1);
  });
});

describe('forgetting a continuation', () => {
  it('leaves a start in progress when the agent gets a new turn', async () => {
    await claim();
    await deleteAgentLimitContinuations({ db, agentId: AGENT });
    expect(await states()).toHaveLength(1);

    await handBackLimitContinuation({ db, id: RUN });
    await deleteAgentLimitContinuations({ db, agentId: AGENT });
    expect(await states()).toEqual([]);
  });

  it('deletes one by id', async () => {
    await deleteLimitContinuation({ db, id: RUN });

    expect(await states()).toEqual([]);
  });

  it('goes with a deleted agent and with a deleted session', async () => {
    await purgeAgentForDelete({ db, id: AGENT });
    expect(await states()).toEqual([]);

    await db.execute('UPDATE agents SET deleted_at = NULL WHERE id = ?', [AGENT]);
    await replaceLimitContinuation({ db, continuation: stopped });
    await purgeSessionForDelete({ db, id: SESSION });
    expect(await states()).toEqual([]);
  });

  it('waits for a click again after the session was archived', async () => {
    await archiveSession(db, SESSION);
    expect(await list()).toEqual([]);

    await unarchiveSession(db, SESSION);
    expect(await list()).toMatchObject([{ id: RUN, state: 'offered', automaticStarts: 0 }]);
  });

  it('prunes an offer two weeks after its reset and keeps a scheduled one', async () => {
    const later = RESET_MS + 15 * DAY_MS;
    expect((await runDatabaseHygiene({ db, now: later })).limitContinuationsDeleted).toBe(0);

    await moveLimitContinuation({ db, id: RUN, from: 'scheduled', to: 'offered', nowMs: NOW_MS });
    expect((await runDatabaseHygiene({ db, now: later })).limitContinuationsDeleted).toBe(1);
  });
});

describe('continuations of other workspaces', () => {
  const elsewhere = ({ dueBeforeMs }: { readonly dueBeforeMs: number }) =>
    listLimitContinuationsElsewhere({ db, workspaceId: NORTHWIND, dueBeforeMs });

  it('names the agent and the workspace once the reset passed', async () => {
    expect(await elsewhere({ dueBeforeMs: RESET_MS - 1 })).toEqual([]);
    expect(await elsewhere({ dueBeforeMs: RESET_MS })).toEqual([
      {
        id: RUN,
        sessionId: SESSION,
        agentName: 'implementer',
        workspaceId: HARBORLINE,
        workspaceName: 'Harborline',
      },
    ]);
  });

  it('leaves out an offer, an archived session and the open workspace', async () => {
    expect(
      await listLimitContinuationsElsewhere({
        db,
        workspaceId: HARBORLINE,
        dueBeforeMs: RESET_MS,
      }),
    ).toEqual([]);

    await archiveSession(db, SESSION);
    expect(await elsewhere({ dueBeforeMs: RESET_MS })).toEqual([]);

    await unarchiveSession(db, SESSION);
    expect(await elsewhere({ dueBeforeMs: RESET_MS })).toEqual([]);
  });
});
