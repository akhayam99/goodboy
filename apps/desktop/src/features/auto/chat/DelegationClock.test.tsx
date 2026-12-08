// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { EMPTY_DURATION_HISTORY, type DurationHistory } from '@goodboy/core/estimates';
import { brandId, type AgentId, type MeasuredTurnSpan } from '@goodboy/types';
import { estimateKeyOf } from '../../workTreeModel/agentWorkTime';
import { WorkTimeContext, type WorkTimeSource } from '../../workTreeModel/workTimeSource';
import { DelegationClock } from './DelegationClock';

const CHILD = brandId<AgentId>({ value: 'agent-implementer' });
const MINUTE_MS = 60_000;
const START = Date.parse('2026-10-16T09:00:00.000Z');

type SpanParams = {
  readonly startedAtMs: number;
  readonly endedAtMs: number;
};

const spanOf = ({ startedAtMs, endedAtMs }: SpanParams): MeasuredTurnSpan => ({
  agentId: CHILD,
  parentAgentId: null,
  agentStatus: null,
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  effort: null,
  startedAtMs,
  endedAtMs,
  endReason: 'succeeded',
  costUsd: null,
  touchedMountIds: null,
});

const SOURCE: WorkTimeSource = {
  nowMs: START + 30 * MINUTE_MS,
  spans: [
    spanOf({ startedAtMs: START, endedAtMs: START + 2 * MINUTE_MS }),
    spanOf({ startedAtMs: START + 20 * MINUTE_MS, endedAtMs: START + 21 * MINUTE_MS }),
  ],
  history: null,
  liveStartMs: new Map(),
  childrenOf: new Map(),
};

const KEY = estimateKeyOf({
  role: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  effort: null,
  size: null,
});

const HISTORY: DurationHistory = {
  ...EMPTY_DURATION_HISTORY,
  steps: [4, 6, 8, 10, 12].map((minutes) => ({
    role: 'implementer',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    effort: null,
    activeMs: minutes * MINUTE_MS,
    costUsd: 1,
    endedAtMs: START + 29 * MINUTE_MS,
  })),
  orchestratedRuns: [],
};

type ClockParams = {
  readonly history: DurationHistory | null;
  readonly isLive: boolean;
};

const clockText = ({ history, isLive }: ClockParams): string => {
  const view = render(
    <WorkTimeContext.Provider value={{ ...SOURCE, history }}>
      <DelegationClock agentId={CHILD} isLive={isLive} estimateKey={KEY} />
    </WorkTimeContext.Provider>,
  );
  return view.container.textContent ?? '';
};

afterEach(cleanup);

describe('DelegationClock', () => {
  it('counts the child execution only, never the wait on you between its turns', () => {
    const view = render(
      <WorkTimeContext.Provider value={SOURCE}>
        <DelegationClock agentId={CHILD} isLive={false} />
      </WorkTimeContext.Provider>,
    );

    expect(view.container.textContent).toBe('3m');
  });

  it('draws nothing without the active-time source', () => {
    const view = render(<DelegationClock agentId={CHILD} isLive={false} />);

    expect(view.container.textContent).toBe('');
  });

  it('shows the expected time next to the clock while it runs, when history exists', () => {
    expect(clockText({ history: HISTORY, isLive: true })).toMatch(/^3m of .*\d/);
  });

  it('never invents an expected time without history', () => {
    expect(clockText({ history: null, isLive: true })).toBe('3m');
  });

  it('shows the final time only once it is done', () => {
    expect(clockText({ history: HISTORY, isLive: false })).toBe('3m');
  });
});
