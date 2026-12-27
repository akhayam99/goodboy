import { describe, expect, it } from 'vitest';
import type {
  IsoDateTime,
  ProviderId,
  ProviderRunId,
  SessionId,
  TelemetryRecord,
  TelemetryRecordId,
} from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { lastTurnTokensOf } from './lastTurnTokensOf';

type RecordParams = {
  readonly run: string;
  readonly provider: ProviderId;
  readonly minute: number;
  readonly contextTokens?: number;
  readonly kind?: TelemetryRecord['kind'];
};

const recordOf = ({
  run,
  provider,
  minute,
  contextTokens,
  kind = 'turn',
}: RecordParams): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: `telemetry-${run}` }),
  runId: brandId<ProviderRunId>({ value: run }),
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  kind,
  provider,
  model: 'claude-sonnet-5-6',
  inputTokens: 10,
  outputTokens: 10,
  cachedInputTokens: 0,
  estimatedCostUsd: 0,
  ...(contextTokens === undefined ? {} : { contextTokens }),
  recordedAt: brandId<IsoDateTime>({ value: `2026-12-27T09:0${minute}:00.000Z` }),
});

const RUNS = ['run-1', 'run-2', 'run-3'].map((value) => brandId<ProviderRunId>({ value }));

describe('lastTurnTokensOf', () => {
  it('reads what the provider counted on the last turn', () => {
    const telemetry = [
      recordOf({ run: 'run-2', provider: 'anthropic', minute: 2, contextTokens: 170_000 }),
      recordOf({ run: 'run-1', provider: 'anthropic', minute: 1, contextTokens: 40_000 }),
    ];

    expect(lastTurnTokensOf({ telemetry, runIds: RUNS, provider: 'anthropic' })).toBe(170_000);
  });

  it('knows nothing when the provider gave no count', () => {
    const telemetry = [
      recordOf({ run: 'run-1', provider: 'anthropic', minute: 1, contextTokens: 40_000 }),
      recordOf({ run: 'run-2', provider: 'anthropic', minute: 2 }),
    ];

    expect(lastTurnTokensOf({ telemetry, runIds: RUNS, provider: 'anthropic' })).toBeNull();
  });

  it('never takes the count of another provider, nor an older one from before the change', () => {
    const telemetry = [
      recordOf({ run: 'run-1', provider: 'anthropic', minute: 1, contextTokens: 170_000 }),
      recordOf({ run: 'run-2', provider: 'codex', minute: 2, contextTokens: 90_000 }),
    ];

    expect(lastTurnTokensOf({ telemetry, runIds: RUNS, provider: 'anthropic' })).toBeNull();
    expect(lastTurnTokensOf({ telemetry, runIds: RUNS, provider: 'codex' })).toBe(90_000);
  });

  it('leaves out other agents and calls that are not turns', () => {
    const telemetry = [
      recordOf({ run: 'run-1', provider: 'anthropic', minute: 1, contextTokens: 40_000 }),
      recordOf({ run: 'run-other', provider: 'anthropic', minute: 2, contextTokens: 190_000 }),
      recordOf({
        run: 'run-3',
        provider: 'anthropic',
        minute: 3,
        contextTokens: 180_000,
        kind: 'summarizer',
      }),
    ];

    expect(lastTurnTokensOf({ telemetry, runIds: RUNS, provider: 'anthropic' })).toBe(40_000);
  });
});
