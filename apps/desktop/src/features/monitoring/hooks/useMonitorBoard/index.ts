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
        model.allItems.flatMap((item) => (item.mount === null ? [] : [item.mount.worktreePath])),
      ),
    ],
    [model.allItems],
  );
  const { diskOf } = useMonitorDisk({ paths });

  return useMemo(() => {
    const grouped = sessionGroupsOf({ items: model.items, sessions, projects, diskOf, sort });
    return {
      ...grouped,
      totals: monitoringTotalsOf({
        processes: model.processes,
        rows: model.allPorts,
        worktreePaths: paths,
        diskOf,
      }),
      cpuHistory: history.cpu,
      memoryHistory: history.memory,
    };
  }, [
    model.items,
    model.processes,
    model.allPorts,
    paths,
    sessions,
    projects,
    diskOf,
    sort,
    history,
  ]);
};
