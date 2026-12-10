import type { ProcessLoad } from '@goodboy/core/monitoring';
import type { MonitorHistory } from './types';

export const HISTORY_SIZE = 60;

export const EMPTY_MONITOR_HISTORY: MonitorHistory = { cpu: [], memory: [] };

type Params = {
  readonly history: MonitorHistory;
  readonly load: ProcessLoad;
};

export const pushHistory = ({ history, load }: Params): MonitorHistory => ({
  cpu: [...history.cpu, load.cpuPercent].slice(-HISTORY_SIZE),
  memory: [...history.memory, load.memoryBytes].slice(-HISTORY_SIZE),
});
