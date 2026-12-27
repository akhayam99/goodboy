import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listLeadSpeechEvents } from './lead-speech';
import { insertTurnEventsBatch } from './turn-event';

const workspaceId = brandId<WorkspaceId>({ value: 'workspace-1' });
const sessionId = brandId<SessionId>({ value: 'session-1' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const OTHER = brandId<AgentId>({ value: 'agent-other' });
const runId = brandId<ProviderRunId>({ value: 'run-1' });

type AtParams = {
  readonly second: number;
};

const atOf = ({ second }: AtParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.UTC(2026, 9, 13, 12, 0, second)).toISOString() });

const EVENTS: ReadonlyArray<TurnEvent> = [
  { kind: 'user_text', runId, text: 'Fix the credit', at: atOf({ second: 1 }) },
  { kind: 'assistant_text', runId, delta: 'I look ', at: atOf({ second: 2 }) },
  {
    kind: 'tool_call_start',
    runId,
    toolUseId: 'tool-1',
    toolName: 'Read',
    input: { file_path: 'postCredit.ts' },
    at: atOf({ second: 3 }),
  },
  {
    kind: 'tool_call_end',
    runId,
    toolUseId: 'tool-1',
    output: 'a long file',
    isError: false,
    at: atOf({ second: 4 }),
  },
  { kind: 'assistant_text', runId, delta: 'It is fixed.', at: atOf({ second: 5 }) },
  {
    kind: 'lead_edit',
    runId,
    state: 'applied',
    sha: '4f67ace72a',
    parentSha: '0b1c2d3e4f',
    mountId: 'mount-1',
    worktreePath: '/tmp/payments-api',
    branch: 'hl/fix-credit',
    summary: 'Keep the event id',
    files: [],
    at: atOf({ second: 6 }),
  },
];

describe('listLeadSpeechEvents', () => {
  let db: Database;

  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    const now = Date.now();
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [workspaceId, 'workspace', '/tmp/workspace', now, now],
    );
    await db.execute(
      'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [sessionId, workspaceId, 'goal', 'idle', now, now],
    );
    await db.execute(
      'INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, ?, ?), (?, ?, 1, ?, ?)',
      [LEAD, sessionId, 'lead', 'completed', OTHER, sessionId, 'other', 'completed'],
    );
    await insertTurnEventsBatch(
      db,
      [LEAD, OTHER].flatMap((agentId) =>
        EVENTS.map((event, index) => ({ id: `${agentId}-${index}`, sessionId, agentId, event })),
      ),
    );
  });

  it('gives what a Lead said and where it was cut, with no tool input or output', async () => {
    const byAgent = await listLeadSpeechEvents({ db, agentIds: [LEAD] });

    expect([...byAgent.keys()]).toEqual([LEAD]);
    expect(byAgent.get(LEAD)?.map(({ kind }) => kind)).toEqual([
      'user_text',
      'assistant_text',
      'break',
      'assistant_text',
      'lead_edit',
    ]);
    expect(byAgent.get(LEAD)?.at(1)).toEqual({
      kind: 'assistant_text',
      runId,
      delta: 'I look ',
      at: atOf({ second: 2 }),
    });
    expect(JSON.stringify(byAgent.get(LEAD))).not.toContain('postCredit.ts');
  });

  it('reads several Leads at once, and one that never spoke as empty', async () => {
    const silent = brandId<AgentId>({ value: 'agent-silent' });
    const byAgent = await listLeadSpeechEvents({ db, agentIds: [LEAD, OTHER, silent] });

    expect(byAgent.get(OTHER)).toHaveLength(5);
    expect(byAgent.get(silent)).toEqual([]);
    expect((await listLeadSpeechEvents({ db, agentIds: [] })).size).toBe(0);
  });

  it('finds the rows through the index of the agent', async () => {
    const plan = await db.select<{ readonly detail: string }>(
      'EXPLAIN QUERY PLAN SELECT agent_id FROM turn_events WHERE agent_id IN (?, ?) ORDER BY agent_id, created_at, rowid',
      [LEAD, OTHER],
    );
    expect(plan.map(({ detail }) => detail).join(' ')).toContain('idx_turn_events_agent_created');
  });
});
