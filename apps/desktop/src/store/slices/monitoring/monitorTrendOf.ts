import { processLoadOf, type MonitorProcess } from '@goodboy/core/monitoring';
import { pushHistory } from './historyRing';
import { hotStreaksOf } from './hotStreaks';
import type { MonitoringSliceState } from './state';

type Params = {
  readonly state: Pick<MonitoringSliceState, 'monitorHistory' | 'monitorHotStreaks'>;
  readonly processes: ReadonlyArray<MonitorProcess>;
};

export const monitorTrendOf = ({ state, processes }: Params) => ({
  monitorHistory: pushHistory({
    history: state.monitorHistory,
    load: processLoadOf({ processes }),
  }),
  monitorHotStreaks: hotStreaksOf({ previous: state.monitorHotStreaks, processes }),
});
