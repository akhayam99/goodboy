import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { hotStreaksOfText, hotStreaksTextOf } from '../../hotStreaksText';
import { monitoringAlertsOf, type MonitoringAlert } from '../../monitoringAlertsOf';
import { stuckPidsOf } from '../../stuckPidsOf';
import type { MonitoringModel } from '../useMonitoringModel';

type Params = {
  readonly model: MonitoringModel;
  readonly now: number;
  readonly idleCounts: ReadonlyMap<number, number>;
};

export const useMonitoringAlerts = ({
  model,
  now,
  idleCounts,
}: Params): ReadonlyArray<MonitoringAlert> => {
  const streakText = useAppStore((state) => hotStreaksTextOf({ streaks: state.monitorHotStreaks }));

  return useMemo(
    () =>
      monitoringAlertsOf({
        items: model.items,
        streaks: hotStreaksOfText({ text: streakText }),
        stuckPids: stuckPidsOf({ items: model.items, now, idleCounts }),
        downPins: model.pinned.filter((row) => row.state === 'free').map((row) => row.port),
        conflicts: model.allPorts.filter((row) => row.collision !== undefined),
      }),
    [model.items, model.pinned, model.allPorts, streakText, now, idleCounts],
  );
};
