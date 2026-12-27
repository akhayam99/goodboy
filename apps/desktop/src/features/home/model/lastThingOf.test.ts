import { describe, expect, it } from 'vitest';
import { anAgent } from '@goodboy/types/testing';
import { brandId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { lastThingOf } from './lastThingOf';
import type { TraceRow } from './traceOf';

const SESSION = brandId<SessionId>({ value: 'session-refunds' });

const NOON = Date.parse('2026-12-27T12:00:00.000Z');

const stopped: TraceRow = {
  kind: 'stopped',
  id: 'stopped:1',
  sessionId: SESSION,
  title: 'Replay the refunds',
  atMs: NOON,
};

type FinishedParams = {
  readonly atMs: number;
};

const finishedOf = ({ atMs }: FinishedParams) => ({
  ...anAgent({ sessionId: SESSION, name: 'Implementer' }),
  status: 'completed' as const,
  lastFinishedAt: brandId<IsoDateTime>({ value: new Date(atMs).toISOString() }),
});

describe('lastThingOf', () => {
  it('says the newest thing of this session', () => {
    expect(
      lastThingOf({
        sessionId: SESSION,
        trace: [stopped],
        agents: [finishedOf({ atMs: NOON + 60_000 })],
      }),
    ).toBe('Implementer finished');
    expect(
      lastThingOf({
        sessionId: SESSION,
        trace: [stopped],
        agents: [finishedOf({ atMs: NOON - 60_000 })],
      }),
    ).toBe('An agent stopped');
  });

  it('says nothing when nothing is known of the session', () => {
    expect(lastThingOf({ sessionId: 'another', trace: [stopped], agents: undefined })).toBeNull();
  });
});
