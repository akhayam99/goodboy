import type { TelemetryRecord } from '@goodboy/types';
import {
  buildModelBreakdown,
  coverageTurnCounts,
  type CoverageTurnCounts,
} from './components/spend/lib';

type Params = {
  readonly records: ReadonlyArray<TelemetryRecord>;
};

const turnsOf = ({ records }: Params): ReadonlyArray<TelemetryRecord> => {
  const turns = new Map<string, TelemetryRecord>();
  for (const record of records) {
    if (record.kind !== 'turn') {
      continue;
    }
    const known = turns.get(record.runId);
    turns.set(record.runId, {
      ...record,
      estimatedCostUsd: (known?.estimatedCostUsd ?? 0) + record.estimatedCostUsd,
    });
  }
  return [...turns.values()];
};

export const turnCoverageOf = ({ records }: Params): CoverageTurnCounts =>
  coverageTurnCounts(buildModelBreakdown(turnsOf({ records })));
