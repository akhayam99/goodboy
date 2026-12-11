import { processLoadOf, type MonitorProcess, type PortRow } from '@goodboy/core/monitoring';
import { diskBytesOf } from './diskBytesOf';
import { portsInUseOf } from './portsInUseOf';
import type { DiskParams } from './sessionGroupsOf';

type Params = {
  readonly processes: ReadonlyArray<MonitorProcess>;
  readonly rows: ReadonlyArray<PortRow>;
  readonly worktreePaths: ReadonlyArray<string>;
  readonly diskOf: (params: DiskParams) => number | null;
};

export type MonitoringTotals = {
  readonly cpuPercent: number;
  readonly memoryBytes: number;
  readonly processCount: number;
  readonly portsInUse: number;
  readonly diskBytes: number | null;
};

export const monitoringTotalsOf = ({
  processes,
  rows,
  worktreePaths,
  diskOf,
}: Params): MonitoringTotals => ({
  ...processLoadOf({ processes }),
  processCount: processes.length,
  portsInUse: portsInUseOf({ rows }),
  diskBytes: diskBytesOf({ paths: worktreePaths, diskOf }),
});
