import { portRowsOnMacOf } from './portRowsOnMacOf';
import { portsInUseOf } from './portsInUseOf';
import type { SplitPortRows } from './splitPortRows';

type Params = {
  readonly split: Pick<SplitPortRows, 'pinned' | 'goodboy' | 'workspace' | 'listening'>;
};

export type MonitoringSignal = {
  readonly inUse: number;
  readonly downPins: ReadonlyArray<number>;
};

export const monitoringSignal = ({ split }: Params): MonitoringSignal => ({
  inUse: portsInUseOf({ rows: portRowsOnMacOf({ split }) }),
  downPins: [
    ...new Set(split.pinned.filter((row) => row.state === 'free').map((row) => row.port)),
  ].sort((a, b) => a - b),
});
