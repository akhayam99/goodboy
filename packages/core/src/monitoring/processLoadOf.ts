import type { MonitorProcess } from './types';

type Params = {
  readonly processes: ReadonlyArray<MonitorProcess>;
};

export type ProcessLoad = {
  readonly cpuPercent: number;
  readonly memoryBytes: number;
};

type CpuParams = {
  readonly process: MonitorProcess;
};

export const cpuNowOf = ({ process }: CpuParams): number =>
  process.cpuInstantPercent ?? process.cpuPercent;

export const processLoadOf = ({ processes }: Params): ProcessLoad => ({
  cpuPercent: processes.reduce((sum, process) => sum + cpuNowOf({ process }), 0),
  memoryBytes: processes.reduce((sum, process) => sum + process.rssBytes, 0),
});
