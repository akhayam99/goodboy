import { expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { insertTurnEvent, listPermissionEventsOfRun } from './turn-event';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });
const CHILD = brandId<AgentId>({ value: 'child' });
const OTHER = brandId<AgentId>({ value: 'other' });
const RUN = brandId<ProviderRunId>({ value: 'run-child' });
const OLD_RUN = brandId<ProviderRunId>({ value: 'run-old' });
const AT = brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' });

type AskParams = {
  readonly toolUseId: string;
  readonly agentId?: AgentId;
  readonly runId?: ProviderRunId;
};

it('lists the requests and the answers of one run of one agent, in order', async () => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w1', 'Harborline', 'harborline', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, 'w1', 'Reconcile the ledger', 'idle', 1, 1)",
    [SESSION_ID],
  );
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, 'scout', 'completed'), (?, ?, 1, 'other', 'completed')",
    [CHILD, SESSION_ID, OTHER, SESSION_ID],
  );
  const ask = ({ toolUseId, agentId = CHILD, runId = RUN }: AskParams) =>
    insertTurnEvent(db, {
      id: `ask-${toolUseId}`,
      sessionId: SESSION_ID,
      agentId,
      event: {
        kind: 'permission_request',
        runId,
        toolUseId,
        toolName: 'Bash',
        input: { command: 'pnpm install' },
        at: AT,
      },
    });
  await ask({ toolUseId: 'first' });
  await ask({ toolUseId: 'second' });
  await ask({ toolUseId: 'older', runId: OLD_RUN });
  await ask({ toolUseId: 'elsewhere', agentId: OTHER });
  await insertTurnEvent(db, {
    id: 'answer-first',
    sessionId: SESSION_ID,
    agentId: CHILD,
    event: {
      kind: 'permission_decision',
      runId: RUN,
      toolUseId: 'first',
      decision: 'deny',
      ruleId: null,
      decidedBy: 'user',
      at: AT,
    },
  });

  const events = await listPermissionEventsOfRun({ db, agentId: CHILD, runId: RUN });

  expect(
    events.map((event) => [event.kind, 'toolUseId' in event ? event.toolUseId : null]),
  ).toEqual([
    ['permission_request', 'first'],
    ['permission_request', 'second'],
    ['permission_decision', 'first'],
  ]);
});
