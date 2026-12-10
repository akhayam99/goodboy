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
import { isOnTarget } from '../../isOnTarget';
import type { LeftoverRow } from '../../leftoverRows';
import type { MonitorItem } from '../../monitorItem';
import { monitorItemsOf } from '../../monitorItemsOf';
import type { MonitoringTarget } from '../../monitoringTarget';
import { portMountOf } from '../../portMountOf';
import { splitPortRows } from '../../splitPortRows';
import { startedByGoodboy } from '../../startedByGoodboy';
import { unmatchedStarted } from '../../unmatchedStarted';
import { workspacePortSet } from '../../workspacePortSet';
import { useLeftoverRows } from '../useLeftoverRows';

type MonitoringStatus = 'loading' | 'failed' | 'unsupported' | 'ready';

export type MonitoringModel = {
  readonly status: MonitoringStatus;
  readonly error: string | null;
  readonly takenAt: number | null;
  readonly pinned: ReadonlyArray<PortRow>;
  readonly items: ReadonlyArray<MonitorItem>;
  readonly allPorts: ReadonlyArray<PortRow>;
  readonly hiddenCount: number;
  readonly processOf: (pid: number | null) => MonitorProcess | null;
  readonly query: string;
  readonly target: MonitoringTarget | null;
  readonly workspaceId: string;
  readonly leftovers: ReadonlyArray<LeftoverRow>;
  readonly isBranchEmpty: boolean;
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

type RowParams = {
  readonly row: PortRow;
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
  const target = useAppStore((state) =>
    state.appStudio?.kind === 'monitoring' ? (state.appStudio.target ?? null) : null,
  );

  const leftovers = useLeftoverRows({ target });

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
    const isOnPage = ({ row }: RowParams): boolean =>
      isOnTarget({ mount: portMountOf({ row, ledgerBySpawn, mounts }), target });
    const started = unmatchedStarted({
      started: startedByGoodboy({ snapshot, ledger, projects, mounts }),
      rows,
    }).filter((row) => isOnTarget({ mount: row.mount, target }));
    const onPagePinned = split.pinned.filter((row) => isOnPage({ row }));
    const onPageRows = [
      ...onPagePinned,
      ...split.goodboy.filter((row) => isOnPage({ row })),
      ...split.workspace.filter((row) => isOnPage({ row })),
      ...split.listening.filter((row) => isOnPage({ row })),
    ];
    const items = filterMonitorItems({
      items: monitorItemsOf({ ports: onPageRows, started, processOf, ledgerBySpawn, mounts }),
      query,
    });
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
      allPorts: onPageRows,
      hiddenCount: split.hiddenCount,
      processOf,
      query,
      target,
      workspaceId,
      leftovers,
      isBranchEmpty:
        target !== null &&
        onPageRows.length === 0 &&
        started.length === 0 &&
        leftovers.length === 0,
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
    target,
    leftovers,
  ]);
};
