// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type MeasuredTurnSpan,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { sessionAgentTimeOf } from './sessionAgentTimeOf';

const MINUTE = 60_000;

type AtParams = {
  readonly clock: string;
};

const at = ({ clock }: AtParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: `2026-12-25T${clock}:00.000Z` });

const NOW = Date.parse(at({ clock: '10:00' }));
const WORKER = brandId<AgentId>({ value: 'agent-worker' });

type SpanParams = {
  readonly from: string;
  readonly to: string;
};

const spanOf = ({ from, to }: SpanParams): MeasuredTurnSpan => ({
  agentId: WORKER,
  parentAgentId: null,
  agentStatus: 'completed',
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: 'custom',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  effort: null,
  startedAtMs: Date.parse(at({ clock: from })),
  endedAtMs: Date.parse(at({ clock: to })),
  endReason: 'succeeded',
  costUsd: null,
  touchedMountIds: null,
});

type TimeParams = {
  readonly agents: ReadonlyArray<Partial<Agent>>;
  readonly spans?: ReadonlyArray<MeasuredTurnSpan>;
  readonly liveSince?: Readonly<Record<string, IsoDateTime>>;
};

const minutesOf = ({ agents, spans = [], liveSince = {} }: TimeParams): number =>
  sessionAgentTimeOf({
    agents: agents.map((agent) => anAgent(agent)),
    spans,
    liveSince,
    now: NOW,
  }) / MINUTE;

describe('sessionAgentTimeOf', () => {
  it('adds what each agent worked, a running one up to now', () => {
    expect(
      minutesOf({
        agents: [
          {
            status: 'completed',
            startedAt: at({ clock: '08:00' }),
            completedAt: at({ clock: '08:30' }),
          },
          { status: 'running', startedAt: at({ clock: '09:50' }) },
        ],
      }),
    ).toBe(40);
  });

  it('ends a stopped agent when it stopped, not when it last finished before', () => {
    expect(
      minutesOf({
        agents: [
          {
            status: 'stopped',
            startedAt: at({ clock: '09:00' }),
            completedAt: at({ clock: '08:30' }),
            stoppedAt: at({ clock: '09:12' }),
          },
        ],
      }),
    ).toBe(12);
  });

  it('counts the turns of an agent used again, the one it works on included', () => {
    expect(
      minutesOf({
        agents: [{ id: WORKER, status: 'running', startedAt: at({ clock: '09:55' }) }],
        spans: [spanOf({ from: '07:00', to: '07:20' }), spanOf({ from: '08:30', to: '08:40' })],
        liveSince: { [WORKER]: at({ clock: '09:55' }) },
      }),
    ).toBe(35);
  });

  it('does not count a turn twice when it was saved while it still reads as live', () => {
    expect(
      minutesOf({
        agents: [{ id: WORKER, status: 'running', startedAt: at({ clock: '09:50' }) }],
        spans: [spanOf({ from: '09:50', to: '10:00' })],
        liveSince: { [WORKER]: at({ clock: '09:50' }) },
      }),
    ).toBe(10);
  });

  it('says no time it cannot know: never started, no end saved, deleted, a clock gone back', () => {
    expect(
      minutesOf({
        agents: [
          { status: 'pending' },
          { status: 'failed', startedAt: at({ clock: '07:00' }) },
          {
            status: 'completed',
            startedAt: at({ clock: '09:00' }),
            completedAt: at({ clock: '09:20' }),
            deletedAt: at({ clock: '09:30' }),
          },
          {
            status: 'completed',
            startedAt: at({ clock: '09:00' }),
            completedAt: at({ clock: '08:00' }),
          },
        ],
      }),
    ).toBe(0);
  });
});
