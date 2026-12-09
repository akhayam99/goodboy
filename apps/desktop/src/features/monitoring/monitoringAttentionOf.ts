import { cpuNowOf } from '@goodboy/core/monitoring';
import type { AppStore } from '../../store/store';
import { selectPortRows } from '../../store/slices/monitoring/selectPortRows';
import { monitoringAlertsOf, type AlertSubject, type MonitoringAlert } from './monitoringAlertsOf';
import { monitoringSignalOf } from './monitoringSignalOf';

type Params = {
  readonly state: Parameters<typeof monitoringSignalOf>[0]['state'] &
    Pick<AppStore, 'monitorHotStreaks'>;
};

const NO_STUCK: ReadonlySet<number> = new Set();

export const monitoringAttentionOf = ({ state }: Params): ReadonlyArray<MonitoringAlert> => {
  const snapshot = state.monitorSnapshot;
  if (snapshot === null) {
    return [];
  }
  const subjects = snapshot.processes.map((process): AlertSubject => ({
    pid: process.pid,
    name: process.name,
    process,
    cpuPercent: cpuNowOf({ process }),
    memoryBytes: process.rssBytes,
  }));
  return monitoringAlertsOf({
    items: subjects,
    streaks: state.monitorHotStreaks,
    stuckPids: NO_STUCK,
    downPins: monitoringSignalOf({ state })?.downPins ?? [],
    conflicts: selectPortRows(state).filter((row) => row.collision !== undefined),
  });
};
