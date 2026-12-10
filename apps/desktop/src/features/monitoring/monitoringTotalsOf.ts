import { processLoadOf, type MonitorProcess, type PortRow } from '@goodboy/core/monitoring';
import { portsInUseOf } from './portsInUseOf';

type Params = {
  readonly processes: ReadonlyArray<MonitorProcess>;
  readonly rows: ReadonlyArray<PortRow>;
  readonly diskBytes: number | null;
};

export type MonitoringTotals = {
  readonly cpuPercent: number;
  readonly memoryBytes: number;
  readonly processCount: number;
  readonly portsInUse: number;
  readonly diskBytes: number | null;
};

export const monitoringTotalsOf = ({ processes, rows, diskBytes }: Params): MonitoringTotals => ({
  ...processLoadOf({ processes }),
  processCount: processes.length,
  portsInUse: portsInUseOf({ rows }),
  diskBytes,
});
