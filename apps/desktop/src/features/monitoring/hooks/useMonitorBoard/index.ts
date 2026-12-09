import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import type { MonitorGroups, MonitorSort } from '../../monitorItem';
import { monitoringTotalsOf, type MonitoringTotals } from '../../monitoringTotalsOf';
import { sessionGroupsOf } from '../../sessionGroupsOf';
import type { MonitoringModel } from '../useMonitoringModel';
import { useMonitorDisk } from '../useMonitorDisk';

type Params = {
  readonly model: MonitoringModel;
  readonly sort: MonitorSort;
};

export type MonitorBoard = MonitorGroups & {
  readonly totals: MonitoringTotals;
  readonly cpuHistory: ReadonlyArray<number>;
  readonly memoryHistory: ReadonlyArray<number>;
};

export const useMonitorBoard = ({ model, sort }: Params): MonitorBoard => {
  const sessions = useAppStore((state) => state.sessions);
  const projects = useAppStore((state) => state.projects);
  const history = useAppStore((state) => state.monitorHistory);
  const paths = useMemo(
    () => [
      ...new Set(
        model.items.flatMap((item) => (item.mount === null ? [] : [item.mount.worktreePath])),
      ),
    ],
    [model.items],
  );
  const { diskOf } = useMonitorDisk({ paths });

  return useMemo(() => {
    const grouped = sessionGroupsOf({ items: model.items, sessions, projects, diskOf, sort });
    const known = grouped.groups.flatMap((group) => (group.diskBytes === null ? [] : [group]));
    const processes = model.items.flatMap((item) => (item.process === null ? [] : [item.process]));
    return {
      ...grouped,
      totals: monitoringTotalsOf({
        processes,
        rows: model.allPorts,
        diskBytes:
          known.length === 0 ? null : known.reduce((sum, group) => sum + (group.diskBytes ?? 0), 0),
      }),
      cpuHistory: history.cpu,
      memoryHistory: history.memory,
    };
  }, [model.items, model.allPorts, sessions, projects, diskOf, sort, history]);
};
