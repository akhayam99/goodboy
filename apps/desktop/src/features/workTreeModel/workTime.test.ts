// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AgentId, MeasuredTurnSpan } from '@goodboy/types';
import { estimateBasis } from './estimateBasis';
import { formatEstimateRange } from './workTime';
import { familyActiveTime, type WorkTimeSource } from './workTimeSource';

const MINUTE = 60_000;

describe('estimate formatting', () => {
  it('rounds past 20 minutes, collapses a narrow band and floors short work', () => {
    expect(
      formatEstimateRange({ lowMs: 22 * MINUTE, midMs: 30 * MINUTE, highMs: 43 * MINUTE }),
    ).toBe('20-45m');
    expect(formatEstimateRange({ lowMs: 8 * MINUTE, midMs: 9 * MINUTE, highMs: 10 * MINUTE })).toBe(
      '≈ 9m',
    );
    expect(formatEstimateRange({ lowMs: 30_000, midMs: 45_000, highMs: 90_000 })).toBe('<2m');
  });
});

const span = (agentId: string, from: number, to: number): MeasuredTurnSpan => ({
  agentId: agentId as AgentId,
  parentAgentId: null,
  agentStatus: 'completed',
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  effort: null,
  startedAtMs: from * MINUTE,
  endedAtMs: to * MINUTE,
  endReason: 'succeeded',
  costUsd: 0.5,
  touchedMountIds: null,
});

const source = (over: Partial<WorkTimeSource>): WorkTimeSource => ({
  nowMs: 30 * MINUTE,
  spans: [],
  history: null,
  liveStartMs: new Map(),
  childrenOf: new Map(),
  ...over,
});

describe('familyActiveTime', () => {
  it('adds closed turns and the live one, counting parallel subagents once', () => {
    const active = familyActiveTime({
      agentIds: ['step' as AgentId],
      source: source({
        spans: [span('step', 0, 4), span('part', 5, 9), span('other', 0, 20)],
        childrenOf: new Map([['step', ['part' as AgentId, 'late' as AgentId]]]),
        liveStartMs: new Map([['late', 7 * MINUTE]]),
        nowMs: 12 * MINUTE,
      }),
    });

    expect(active).toEqual({ activeMs: 11 * MINUTE, isLive: true, hasStarted: true });
  });
});

describe('estimateBasis', () => {
  it('says which history a fallback estimate leans on', () => {
    const basis = estimateBasis({
      estimate: {
        tier: 'provider',
        size: null,
        sampleCount: 31,
        lowMs: 1,
        midMs: 2,
        highMs: 3,
        cost: null,
      },
      key: { role: 'planner', provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
      unit: 'step',
    });

    expect(basis).toMatch(
      /^Not enough runs on .+ high yet\. Based on 31 finished planner steps on any Claude model, last 90 days\. Machine time only\.$/,
    );
  });
});
