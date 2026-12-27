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
import { listLeadSpeech } from './lead-speech';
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

const msOf = ({ second }: AtParams): number => Date.parse(atOf({ second }));

const nextRunId = brandId<ProviderRunId>({ value: 'run-2' });

const EVENTS: ReadonlyArray<TurnEvent> = [
  { kind: 'user_text', runId, text: 'Fix the credit', at: atOf({ second: 1 }) },
  { kind: 'assistant_text', runId, delta: 'I look ', at: atOf({ second: 2 }) },
  { kind: 'assistant_text', runId, delta: 'first.', at: atOf({ second: 3 }) },
  {
    kind: 'tool_call_start',
    runId,
    toolUseId: 'tool-1',
    toolName: 'Read',
    input: { file_path: 'postCredit.ts' },
    at: atOf({ second: 4 }),
  },
  {
    kind: 'tool_call_end',
    runId,
    toolUseId: 'tool-1',
    output: 'a long file',
    isError: false,
    at: atOf({ second: 5 }),
  },
  { kind: 'assistant_text', runId, delta: 'It is fixed.', at: atOf({ second: 6 }) },
  { kind: 'assistant_text', runId: nextRunId, delta: 'Again.', at: atOf({ second: 7 }) },
];

describe('listLeadSpeech', () => {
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

  it('gives each thing a Lead said in one piece, cut where it stopped to work', async () => {
    const byAgent = await listLeadSpeech({ db, agentIds: [LEAD] });

    expect([...byAgent]).toEqual([
      [
        LEAD,
        {
          fromMs: msOf({ second: 1 }),
          readMs: [msOf({ second: 1 })],
          texts: [
            { startMs: msOf({ second: 2 }), endMs: msOf({ second: 3 }), text: 'I look first.' },
            { startMs: msOf({ second: 6 }), endMs: msOf({ second: 6 }), text: 'It is fixed.' },
            { startMs: msOf({ second: 7 }), endMs: msOf({ second: 7 }), text: 'Again.' },
          ],
        },
      ],
    ]);
  });

  it('reads several Leads at once, and one that never spoke as empty', async () => {
    const silent = brandId<AgentId>({ value: 'agent-silent' });
    const byAgent = await listLeadSpeech({ db, agentIds: [LEAD, OTHER, silent] });

    expect(byAgent.get(OTHER)).toEqual(byAgent.get(LEAD));
    expect(byAgent.get(silent)).toEqual({ texts: [], readMs: [], fromMs: null });
    expect((await listLeadSpeech({ db, agentIds: [] })).size).toBe(0);
  });

  it('finds the rows through the index of the agent', async () => {
    const plan = await db.select<{ readonly detail: string }>(
      'EXPLAIN QUERY PLAN SELECT agent_id FROM turn_events WHERE agent_id IN (?, ?) ORDER BY agent_id, created_at, rowid',
      [LEAD, OTHER],
    );
    expect(plan.map(({ detail }) => detail).join(' ')).toContain('idx_turn_events_agent_created');
  });
});
