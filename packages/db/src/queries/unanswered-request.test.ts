import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type AutoTreeId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { insertTurnEvent } from './turn-event';
import { listUnansweredRequests } from './unanswered-request';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });
const CHILD = brandId<AgentId>({ value: 'child' });
const TREE = brandId<AutoTreeId>({ value: 'tree-1' });
const RUN = brandId<ProviderRunId>({ value: 'run-child' });
const ENDED_MS = 1_800_000_000_000;

type EventParams = {
  readonly id: string;
  readonly atMs: number;
  readonly event: TurnEvent;
};

type DecisionParams = {
  readonly toolUseId: string;
  readonly decidedBy: 'engine' | 'user';
  readonly decision?: 'allow' | 'deny';
  readonly runId?: ProviderRunId;
  readonly isUnanswered?: boolean;
  readonly reason?: string;
};

type RequestParams = {
  readonly toolUseId: string;
  readonly command: string;
  readonly runId?: ProviderRunId;
};

const isoAt = (ms: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

describe('listUnansweredRequests', () => {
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
      `INSERT INTO agents (id, session_id, ordinal, name, status, provider_run_id) VALUES
         ('lead', ?, 0, 'lead', 'completed', 'run-lead'), (?, ?, 1, 'scout', 'completed', ?)`,
      [SESSION_ID, CHILD, SESSION_ID, RUN],
    );
    await db.execute(
      `INSERT INTO auto_trees (id, root_agent_id, session_id, cap_usd, created_at, updated_at, hard_deadline_at)
       VALUES (?, 'lead', ?, 5, 1, 1, 9)`,
      [TREE, SESSION_ID],
    );
    await db.execute(
      `INSERT INTO auto_delegations
         (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
          first_attempt_id, role, request_json, target_json, routing_json, state, deadline_at, created_at)
       VALUES ('delegation-1', ?, 1, 'request-1', 'hash', 'batch-1', 0, ?, 'attempt-1',
               'scout', '{}', '{}', '{}', 'running', 9, 1)`,
      [TREE, CHILD],
    );
    await db.execute(
      `INSERT INTO auto_attempts
         (id, delegation_id, tree_id, generation, ordinal, state, outcome, run_id, started_at, ended_at)
       VALUES ('attempt-1', 'delegation-1', ?, 1, 1, 'ended', 'completed', ?, 1, ?)`,
      [TREE, RUN, ENDED_MS],
    );
  });

  const save = async ({ id, atMs, event }: EventParams): Promise<void> => {
    await insertTurnEvent(db, { id, sessionId: SESSION_ID, agentId: CHILD, event });
    await db.execute('UPDATE turn_events SET created_at = ? WHERE id = ?', [atMs, id]);
  };

  const request = ({ toolUseId, command, runId = RUN }: RequestParams) =>
    save({
      id: `ask-${toolUseId}`,
      atMs: ENDED_MS - 800,
      event: {
        kind: 'permission_request',
        runId,
        toolUseId,
        toolName: 'Bash',
        input: { command },
        at: isoAt(ENDED_MS - 800),
      },
    });

  const decide = ({
    toolUseId,
    decidedBy,
    decision = 'deny',
    runId = RUN,
    isUnanswered,
    reason,
  }: DecisionParams) =>
    save({
      id: `answer-${toolUseId}`,
      atMs: ENDED_MS + 12_000,
      event: {
        kind: 'permission_decision',
        runId,
        toolUseId,
        decision,
        scope: 'once',
        ruleId: null,
        decidedBy,
        ...(isUnanswered === undefined ? {} : { isUnanswered }),
        ...(reason === undefined ? {} : { reason }),
        at: isoAt(ENDED_MS + 12_000),
      },
    });

  it('lists what the app denied, whole, in order, and whether nobody answered or why', async () => {
    const long = `pnpm db:migrate ${'--dry-run '.repeat(60)}`.trim();
    await request({ toolUseId: 'one', command: long });
    await request({ toolUseId: 'two', command: 'pnpm test' });
    await decide({ toolUseId: 'one', decidedBy: 'engine', isUnanswered: true });
    await decide({
      toolUseId: 'two',
      decidedBy: 'engine',
      reason: 'The scout grants cover it, so it was not run.',
    });

    expect(await listUnansweredRequests({ db, treeId: TREE })).toEqual([
      {
        agentId: CHILD,
        toolUseId: 'one',
        toolName: 'Bash',
        input: { command: long },
        isUnanswered: true,
        reason: null,
      },
      {
        agentId: CHILD,
        toolUseId: 'two',
        toolName: 'Bash',
        input: { command: 'pnpm test' },
        isUnanswered: false,
        reason: 'The scout grants cover it, so it was not run.',
      },
    ]);
  });

  it('leaves out what the person answered, and what still waits', async () => {
    await request({ toolUseId: 'denied', command: 'pnpm lint' });
    await request({ toolUseId: 'allowed', command: 'pnpm build' });
    await request({ toolUseId: 'open', command: 'pnpm test' });
    await decide({ toolUseId: 'denied', decidedBy: 'user' });
    await decide({ toolUseId: 'allowed', decidedBy: 'user', decision: 'allow' });

    expect(await listUnansweredRequests({ db, treeId: TREE })).toEqual([]);
  });

  it('forgets a request of a run the agent went past', async () => {
    const before = brandId<ProviderRunId>({ value: 'run-before' });
    await request({ toolUseId: 'old', command: 'pnpm db:migrate', runId: before });
    await decide({ toolUseId: 'old', decidedBy: 'engine', runId: before });

    expect(await listUnansweredRequests({ db, treeId: TREE })).toEqual([]);
  });
});
