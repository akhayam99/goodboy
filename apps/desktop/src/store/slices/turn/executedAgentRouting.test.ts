// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type ProviderRunId,
  type TelemetryRecord,
} from '@goodboy/types';
import { executedAgentRouting } from './executedAgentRouting';

const record = (over: Partial<TelemetryRecord>): TelemetryRecord =>
  ({
    id: 'rec-1',
    runId: 'run-1' as ProviderRunId,
    sessionId: 'session-1',
    kind: 'turn',
    provider: 'anthropic',
    model: 'claude-sonnet-4-5',
    inputTokens: 10,
    outputTokens: 2,
    estimatedCostUsd: 0.1,
    recordedAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
    ...over,
  }) as TelemetryRecord;

const FIRST = brandId<ProviderRunId>({ value: 'run-1' });
const SECOND = brandId<ProviderRunId>({ value: 'run-2' });

describe('executedAgentRouting', () => {
  it('reads the current run when the history has not caught up with it', () => {
    expect(
      executedAgentRouting({
        agentRunId: SECOND,
        runHistory: [FIRST],
        records: [record({}), record({ runId: SECOND, provider: 'codex', model: 'gpt-5.1-codex' })],
        liveRouting: {},
      })?.provider,
    ).toBe('codex');
  });

  it('answers null for an agent that never ran', () => {
    expect(
      executedAgentRouting({
        agentRunId: null,
        runHistory: [],
        records: [record({})],
        liveRouting: {},
      }),
    ).toBeNull();
  });

  it('answers null when the runs have no turn telemetry yet', () => {
    expect(
      executedAgentRouting({
        agentRunId: null,
        runHistory: ['run-9' as ProviderRunId],
        records: [record({})],
        liveRouting: {},
      }),
    ).toBeNull();
  });

  it('reports the provider and model of the latest executed run', () => {
    const result = executedAgentRouting({
      agentRunId: null,
      runHistory: ['run-1' as ProviderRunId, 'run-2' as ProviderRunId],
      records: [
        record({ runId: 'run-1' as ProviderRunId }),
        record({
          runId: 'run-2' as ProviderRunId,
          provider: 'codex',
          model: 'gpt-5.1-codex',
          recordedAt: '2026-01-02T00:00:00.000Z' as IsoDateTime,
        }),
      ],
      liveRouting: {},
    });

    expect(result).toEqual({
      provider: 'codex',
      model: 'gpt-5.1-codex',
      effort: null,
      route: null,
    });
  });

  it('skips a newer run without telemetry and reports the last one that ran', () => {
    const result = executedAgentRouting({
      agentRunId: null,
      runHistory: ['run-1' as ProviderRunId, 'run-2' as ProviderRunId],
      records: [record({ runId: 'run-1' as ProviderRunId })],
      liveRouting: {},
    });

    expect(result).toEqual({
      provider: 'anthropic',
      model: 'claude-sonnet-4-5',
      effort: null,
      route: null,
    });
  });

  it('reports the model a running turn was spawned on before its telemetry lands', () => {
    const result = executedAgentRouting({
      agentRunId: null,
      runHistory: ['run-1' as ProviderRunId, 'run-2' as ProviderRunId],
      records: [record({ runId: 'run-1' as ProviderRunId })],
      liveRouting: {
        ['run-2' as ProviderRunId]: {
          provider: 'codex',
          model: 'gpt-5.6-sol',
          effort: 'high',
          route: 'Sign in',
        },
      },
    });

    expect(result).toEqual({
      provider: 'codex',
      model: 'gpt-5.6-sol',
      effort: 'high',
      route: 'Sign in',
    });
  });

  it('lets turn telemetry name the model and keeps the effort the run was started with', () => {
    const result = executedAgentRouting({
      agentRunId: null,
      runHistory: ['run-1' as ProviderRunId],
      records: [record({ runId: 'run-1' as ProviderRunId })],
      liveRouting: {
        ['run-1' as ProviderRunId]: {
          provider: 'codex',
          model: 'gpt-5.6-sol',
          effort: 'high',
          route: 'Sign in',
        },
      },
    });

    expect(result).toEqual({
      provider: 'anthropic',
      model: 'claude-sonnet-4-5',
      effort: 'high',
      route: 'Sign in',
    });
  });

  it('prefers the latest record inside a single run', () => {
    const result = executedAgentRouting({
      agentRunId: null,
      runHistory: ['run-1' as ProviderRunId],
      records: [
        record({ recordedAt: '2026-01-01T00:00:00.000Z' as IsoDateTime }),
        record({
          provider: 'codex',
          model: 'gpt-5.1-codex',
          recordedAt: '2026-01-03T00:00:00.000Z' as IsoDateTime,
        }),
      ],
      liveRouting: {},
    });

    expect(result).toEqual({
      provider: 'codex',
      model: 'gpt-5.1-codex',
      effort: null,
      route: null,
    });
  });

  it('falls back to the persisted agent run id when the history is empty', () => {
    const result = executedAgentRouting({
      agentRunId: 'run-1' as ProviderRunId,
      runHistory: [],
      records: [record({})],
      liveRouting: {},
    });

    expect(result).toEqual({
      provider: 'anthropic',
      model: 'claude-sonnet-4-5',
      effort: null,
      route: null,
    });
  });

  it('ignores telemetry that is not a turn', () => {
    expect(
      executedAgentRouting({
        agentRunId: null,
        runHistory: ['run-1' as ProviderRunId],
        records: [record({ kind: 'summarizer' })],
        liveRouting: {},
      }),
    ).toBeNull();
  });
});
