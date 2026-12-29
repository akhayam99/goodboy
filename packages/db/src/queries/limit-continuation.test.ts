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
  deleteLimitContinuation,
  handBackLimitContinuation,
  listLimitContinuations,
  listLimitContinuationsElsewhere,
  moveLimitContinuation,
  readLimitContinuationState,
  releaseDeadLimitContinuations,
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
  updatedAtMs: NOW_MS,
};

let db: Database;

const states = () => db.select('SELECT id, state FROM limit_continuations');

const list = () => listLimitContinuations({ db, workspaceId: HARBORLINE });

const claim = (claimedBy = 'launch-1/main') =>
  claimLimitContinuation({ db, id: RUN, from: 'scheduled', claimedBy });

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
      continuation: { ...stopped, id: NEXT_RUN, state: 'offered' },
    });

    expect(isStored).toBe(true);
    expect(await states()).toEqual([{ id: NEXT_RUN, state: 'offered' }]);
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

  it('takes an offer nobody scheduled, and hands it back as it was', async () => {
    await moveLimitContinuation({ db, id: RUN, from: 'scheduled', to: 'offered', nowMs: NOW_MS });
    const take = () =>
      claimLimitContinuation({ db, id: RUN, from: 'offered', claimedBy: 'launch-1/main' });

    expect(await take()).toBe(true);
    expect(await take()).toBe(false);
    expect(await readLimitContinuationState({ db, id: RUN })).toBe('starting');
    expect(await handBackLimitContinuation({ db, id: RUN, to: 'offered' })).toBe(true);
    expect(await list()).toEqual([
      { ...stopped, state: 'offered', isSuperseded: false, isAgentRunning: false },
    ]);
  });

  it('knows no state for a stop that is gone', async () => {
    expect(await readLimitContinuationState({ db, id: NEXT_RUN })).toBeNull();
  });
});

describe('releasing a start whose window is gone', () => {
  const release = ({
    ownIds = [],
    otherClaimers = [],
  }: Partial<
    Pick<Parameters<typeof releaseDeadLimitContinuations>[0], 'ownIds' | 'otherClaimers'>
  >) => releaseDeadLimitContinuations({ db, ownIds, otherClaimers, nowMs: NOW_MS + 60 * 60_000 });

  it('leaves the start this window still holds', async () => {
    await claim();

    expect(await release({ ownIds: [RUN] })).toBe(0);
    expect(await states()).toEqual([{ id: RUN, state: 'starting' }]);
  });

  it('leaves the start another open window holds, however long it waits', async () => {
    await claim('launch-1/win-2');

    expect(await release({ otherClaimers: ['launch-1/win-2'] })).toBe(0);
  });

  it.each([
    ['this window lost in a reload', 'launch-1/main'],
    ['a closed window held', 'launch-1/win-3'],
    ['an earlier launch held', 'launch-0/win-2'],
  ])('offers again the start %s', async (_reason, claimedBy) => {
    await claim(claimedBy);

    expect(await release({ otherClaimers: ['launch-1/win-2'] })).toBe(1);
    expect(await states()).toEqual([{ id: RUN, state: 'offered' }]);
  });
});

describe('forgetting a continuation', () => {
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
    expect(await list()).toMatchObject([{ id: RUN, state: 'offered' }]);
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
