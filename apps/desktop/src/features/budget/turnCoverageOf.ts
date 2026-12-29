import type { TelemetryRecord } from '@goodboy/types';
import {
  buildModelBreakdown,
  coverageTurnCounts,
  type CoverageTurnCounts,
} from './components/spend/lib';

type Params = {
  readonly records: ReadonlyArray<TelemetryRecord>;
};

export const turnCoverageOf = ({ records }: Params): CoverageTurnCounts =>
  coverageTurnCounts(buildModelBreakdown(records.filter((record) => record.kind === 'turn')));
