import { useMemo } from 'react';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import { useAppStore } from '../../../../store';
import { EMPTY_MONITORING_VIEW } from '../../../../store/slices/monitoring-view/state';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { selectOwnedMounts } from '../../../../store/slices/monitoring/selectOwnedMounts';
import { selectMonitorTakenAt } from '../../../../store/slices/monitoring/selectMonitorTakenAt';
import { selectPortRows } from '../../../../store/slices/monitoring/selectPortRows';
import { filterMonitorItems } from '../../filterMonitorItems';
import { filterPortRows } from '../../filterPortRows';
import type { LeftoverRow } from '../../leftoverRows';
import type { MonitorItem } from '../../monitorItem';
import { monitorItemsOf } from '../../monitorItemsOf';
import { portRowsOnMacOf } from '../../portRowsOnMacOf';
import { splitPortRows } from '../../splitPortRows';
import { startedByGoodboy } from '../../startedByGoodboy';
import { unmatchedStarted } from '../../unmatchedStarted';
import { workspacePortSet } from '../../workspacePortSet';
import { useLeftoverRows } from '../useLeftoverRows';

const NO_PROCESSES: ReadonlyArray<MonitorProcess> = [];

type MonitoringStatus = 'loading' | 'failed' | 'unsupported' | 'ready';

export type MonitoringModel = {
  readonly status: MonitoringStatus;
  readonly error: string | null;
  readonly takenAt: number | null;
  readonly pinned: ReadonlyArray<PortRow>;
  readonly items: ReadonlyArray<MonitorItem>;
  readonly allItems: ReadonlyArray<MonitorItem>;
  readonly processes: ReadonlyArray<MonitorProcess>;
  readonly allPorts: ReadonlyArray<PortRow>;
  readonly hiddenCount: number;
  readonly processOf: (pid: number | null) => MonitorProcess | null;
  readonly query: string;
  readonly workspaceId: string;
  readonly leftovers: ReadonlyArray<LeftoverRow>;
};

const statusOf = ({
  hasSnapshot,
  isSupported,
  error,
}: {
  readonly hasSnapshot: boolean;
  readonly isSupported: boolean;
  readonly error: string | null;
}): MonitoringStatus => {
  if (!hasSnapshot) {
    return error === null ? 'loading' : 'failed';
  }
  return isSupported ? 'ready' : 'unsupported';
};

export const useMonitoringModel = (): MonitoringModel => {
  const snapshot = useAppStore((state) => state.monitorSnapshot);
  const takenAt = useAppStore((state) => selectMonitorTakenAt({ state }));
  const ledger = useAppStore((state) => state.monitorLedger);
  const error = useAppStore((state) => state.monitorError);
  const rows = useAppStore(selectPortRows);
  const scanned = useAppStore((state) => state.monitorScanned);
  const pinned = useAppStore((state) => state.monitorPinned);
  const hidden = useAppStore((state) => state.monitorHidden);
  const projects = useAppStore((state) => state.projects);
  const mounts = useAppStore((state) => selectOwnedMounts({ state }));
  const workspaceId = useAppStore((state) => state.currentWorkspaceId ?? '');
  const query = useAppStore(
    (state) => (state.monitoringViews[workspaceId] ?? EMPTY_MONITORING_VIEW).query,
  );
  const leftovers = useLeftoverRows();

  return useMemo(() => {
    const split = splitPortRows({
      rows,
      pinned,
      hidden,
      workspacePorts: workspacePortSet({ scanned }),
    });
    const projectNameOf = (projectId: string | null): string | null =>
      projectById(projects, projectId)?.name ?? null;
    const processes = new Map<number, MonitorProcess>();
    for (const process of snapshot?.processes ?? []) {
      processes.set(process.pid, process);
    }
    const processOf = (pid: number | null): MonitorProcess | null =>
      pid === null ? null : (processes.get(pid) ?? null);
    const ledgerBySpawn = new Map(ledger.map((entry) => [entry.spawnId, entry]));
    const started = unmatchedStarted({
      started: startedByGoodboy({ snapshot, ledger, projects, mounts }),
      rows,
    });
    const onPagePinned = split.pinned;
    const onPageRows = portRowsOnMacOf({ split });
    const allItems = monitorItemsOf({
      ports: onPageRows,
      started,
      processOf,
      ledgerBySpawn,
      mounts,
    });
    const items = filterMonitorItems({ items: allItems, query });
    return {
      status: statusOf({
        hasSnapshot: snapshot !== null,
        isSupported: snapshot?.isPlatformSupported ?? true,
        error,
      }),
      error,
      takenAt,
      pinned: filterPortRows({ rows: onPagePinned, query, projectNameOf }),
      items,
      allItems,
      processes: snapshot?.processes ?? NO_PROCESSES,
      allPorts: onPageRows,
      hiddenCount: split.hiddenCount,
      processOf,
      query,
      workspaceId,
      leftovers,
    };
  }, [
    snapshot,
    takenAt,
    ledger,
    error,
    rows,
    scanned,
    pinned,
    hidden,
    projects,
    mounts,
    workspaceId,
    query,
    leftovers,
  ]);
};
