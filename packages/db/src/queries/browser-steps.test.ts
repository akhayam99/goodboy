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
import { listBrowserSteps } from './browser-steps';
import { listLeadSpeech } from './lead-speech';
import {
  insertTurnEventsBatch,
  listLatestTurnEventsForAgent,
  listTurnEventEntriesForAgent,
  listTurnEventsForSession,
} from './turn-event';

const workspaceId = brandId<WorkspaceId>({ value: 'workspace-1' });
const sessionId = brandId<SessionId>({ value: 'session-1' });
const SCOUT = brandId<AgentId>({ value: 'agent-scout' });
const OTHER = brandId<AgentId>({ value: 'agent-other' });
const runId = brandId<ProviderRunId>({ value: 'run-1' });

type StepParams = {
  readonly id: string;
  readonly second: number;
  readonly label?: string;
};

type AtParams = Pick<StepParams, 'second'>;

const msOf = ({ second }: AtParams): number => Date.UTC(2026, 9, 13, 12, 0, second);

const atOf = ({ second }: AtParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(msOf({ second })).toISOString() });

const stepOf = ({ id, second, label = 'Edit' }: StepParams): TurnEvent => ({
  kind: 'browser_step',
  runId: null,
  stepId: id,
  site: 'https://acme.test',
  what: 'click',
  label,
  option: null,
  characters: null,
  lines: null,
  files: [],
  isSave: false,
  isAsAsked: false,
  outcome: 'done',
  reason: null,
  startedAt: msOf({ second }) - 500,
  at: atOf({ second }),
});

const saidOf = ({ second }: AtParams): TurnEvent => ({
  kind: 'assistant_text',
  runId,
  delta: 'I look. ',
  at: atOf({ second }),
});

describe('listBrowserSteps', () => {
  let db: Database;

  const keep = (agentId: AgentId, events: ReadonlyArray<TurnEvent>) =>
    insertTurnEventsBatch(
      db,
      events.map((event, index) => ({
        id: event.kind === 'browser_step' ? event.stepId : `${agentId}-${index}`,
        sessionId,
        agentId,
        event,
      })),
    );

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
      [SCOUT, sessionId, 'scout', 'completed', OTHER, sessionId, 'other', 'completed'],
    );
  });

  it('gives the steps of one agent in order, whole', async () => {
    await keep(SCOUT, [
      stepOf({ id: 'two', second: 2 }),
      saidOf({ second: 3 }),
      stepOf({ id: 'one', second: 1 }),
    ]);
    await keep(OTHER, [stepOf({ id: 'other', second: 1 })]);

    const steps = await listBrowserSteps({ db, agentId: SCOUT });

    expect(steps.map((step) => step.stepId)).toEqual(['one', 'two']);
    expect(steps[0]).toEqual({
      runId: null,
      stepId: 'one',
      site: 'https://acme.test',
      what: 'click',
      label: 'Edit',
      option: null,
      characters: null,
      lines: null,
      files: [],
      isSave: false,
      isAsAsked: false,
      outcome: 'done',
      reason: null,
      startedAt: msOf({ second: 1 }) - 500,
      at: msOf({ second: 1 }),
    });
  });

  it('gives none for an agent that kept none', async () => {
    await keep(OTHER, [saidOf({ second: 1 })]);

    expect(await listBrowserSteps({ db, agentId: OTHER })).toEqual([]);
  });

  it('keeps one row for a step that is told twice', async () => {
    await keep(SCOUT, [stepOf({ id: 'one', second: 1 })]);
    await keep(SCOUT, [stepOf({ id: 'one', second: 1 })]);

    expect(await listBrowserSteps({ db, agentId: SCOUT })).toHaveLength(1);
  });

  it('cuts a huge name of a page and keeps the step', async () => {
    await keep(SCOUT, [stepOf({ id: 'one', second: 1, label: 'x'.repeat(2_000_000) })]);

    const [step] = await listBrowserSteps({ db, agentId: SCOUT });
    expect(step?.stepId).toBe('one');
    expect(step?.label?.length).toBeLessThan(200_000);
  });

  it('never hands a step to a reader of transcripts', async () => {
    await keep(SCOUT, [
      saidOf({ second: 1 }),
      stepOf({ id: 'one', second: 2, label: 'Page words' }),
      saidOf({ second: 3 }),
    ]);

    const read = [
      (await listLatestTurnEventsForAgent({ db, agentId: SCOUT, limit: 10 })).events,
      (await listTurnEventEntriesForAgent({ db, agentId: SCOUT })).map(({ event }) => event),
      await listTurnEventsForSession(db, sessionId),
    ];

    for (const events of read) {
      expect(events.map((event) => event.kind)).toEqual(['assistant_text', 'assistant_text']);
    }
  });

  it('does not cut what an agent said in two', async () => {
    await keep(SCOUT, [
      saidOf({ second: 1 }),
      stepOf({ id: 'one', second: 2 }),
      saidOf({ second: 3 }),
    ]);

    const speech = await listLeadSpeech({ db, agentIds: [SCOUT] });
    expect(speech.get(SCOUT)?.texts.map(({ text }) => text)).toEqual(['I look. I look. ']);
  });
});
