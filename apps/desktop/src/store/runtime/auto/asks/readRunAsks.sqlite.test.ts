import { expect, it } from 'vitest';
import { insertTurnEvent } from '@goodboy/db';
import { makeMigratedTestDatabase } from '@goodboy/db/test-helpers';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { readRunAsks } from './readRunAsks';

const SESSION = brandId<SessionId>({ value: 'session-ledger' });
const CHILD = brandId<AgentId>({ value: 'child' });
const FIRST_RUN = brandId<ProviderRunId>({ value: 'run-first' });
const SECOND_RUN = brandId<ProviderRunId>({ value: 'run-second' });
const AT = brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' });

type WorldParams = {
  readonly status: string;
  readonly askedIn?: ProviderRunId;
  readonly lastRun?: ProviderRunId;
};

const asksOf = async ({ status, askedIn = FIRST_RUN, lastRun = askedIn }: WorldParams) => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w1', 'Harborline', 'harborline', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, 'w1', 'Reconcile the ledger', 'idle', 1, 1)",
    [SESSION],
  );
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status, provider_run_id) VALUES (?, ?, 0, 'scout', ?, ?)",
    [CHILD, SESSION, status, lastRun],
  );
  await insertTurnEvent(db, {
    id: 'ask',
    sessionId: SESSION,
    agentId: CHILD,
    event: {
      kind: 'permission_request',
      runId: askedIn,
      toolUseId: 'install',
      toolName: 'Bash',
      input: { command: 'pnpm install' },
      at: AT,
    },
  });
  return readRunAsks({ db, agentId: CHILD, runId: FIRST_RUN });
};

it('reads the request of an agent that waits for its answer', async () => {
  expect(await asksOf({ status: 'running' })).toEqual(['pnpm install']);
});

it.each(['failed', 'completed', 'stopped'])(
  'reads no request of an agent that is %s, because no card asks for it',
  async (status) => {
    expect(await asksOf({ status })).toEqual([]);
  },
);

it('reads the last run of the agent when the same turn was tried again', async () => {
  expect(await asksOf({ status: 'running', askedIn: SECOND_RUN })).toEqual(['pnpm install']);
  expect(await asksOf({ status: 'running', lastRun: SECOND_RUN })).toEqual([]);
});
