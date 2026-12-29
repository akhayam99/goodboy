// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type ProviderName,
  type ProviderRunId,
  type SessionId,
  type TelemetryRecord,
  type TelemetryRecordId,
} from '@goodboy/types';
import { turnCoverageOf } from './turnCoverageOf';

type RecordParams = {
  readonly id: string;
  readonly runId: string;
  readonly provider: ProviderName;
  readonly model: string;
  readonly costUsd: number;
  readonly kind?: TelemetryRecord['kind'];
};

const record = ({
  id,
  runId,
  provider,
  model,
  costUsd,
  kind = 'turn',
}: RecordParams): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: id }),
  runId: brandId<ProviderRunId>({ value: runId }),
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  kind,
  provider,
  model,
  inputTokens: 10,
  outputTokens: 20,
  estimatedCostUsd: costUsd,
  recordedAt: brandId<IsoDateTime>({ value: '2026-08-01T00:00:00.000Z' }),
});

const UNPRICED = { provider: 'copilot', model: 'northwind-large' } as const;

describe('how many turns a limit can not count', () => {
  it('counts a turn of ten steps once, beside one with no price', () => {
    const steps = Array.from({ length: 10 }, (_, step) =>
      record({
        id: `step-${step}`,
        runId: 'run-steps',
        provider: 'anthropic',
        model: 'claude-sonnet-5-5',
        costUsd: 0.1,
      }),
    );

    expect(
      turnCoverageOf({
        records: [...steps, record({ id: 'free', runId: 'run-free', costUsd: 0, ...UNPRICED })],
      }),
    ).toMatchObject({ total: 2, unpriced: 1 });
  });

  it('takes a turn as counted when one of its steps has a price', () => {
    const coverage = turnCoverageOf({
      records: [
        record({ id: 'a', runId: 'run-mixed', costUsd: 0.2, ...UNPRICED }),
        record({ id: 'b', runId: 'run-mixed', costUsd: 0, ...UNPRICED }),
      ],
    });

    expect(coverage).toMatchObject({ total: 1, unpriced: 0 });
  });

  it('leaves out what is not a turn', () => {
    expect(
      turnCoverageOf({
        records: [record({ id: 'a', runId: 'run-a', costUsd: 0, kind: 'summarizer', ...UNPRICED })],
      }),
    ).toMatchObject({ total: 0, unpriced: 0 });
  });
});
