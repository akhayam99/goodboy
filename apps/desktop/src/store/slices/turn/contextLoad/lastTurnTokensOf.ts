import { contextTokensForUsage } from '@goodboy/core/providers';
import type { ProviderId, ProviderRunId, TelemetryRecord } from '@goodboy/types';

type Params = {
  readonly telemetry: ReadonlyArray<TelemetryRecord>;
  readonly runIds: ReadonlyArray<ProviderRunId>;
  readonly provider: ProviderId;
};

export const lastTurnTokensOf = ({ telemetry, runIds, provider }: Params): number | null => {
  const last = telemetry
    .filter((record) => record.kind === 'turn' && runIds.includes(record.runId))
    .reduce<TelemetryRecord | null>(
      (latest, record) =>
        latest === null || latest.recordedAt <= record.recordedAt ? record : latest,
      null,
    );
  return last === null || last.provider !== provider
    ? null
    : contextTokensForUsage({ contextTokens: last.contextTokens });
};
