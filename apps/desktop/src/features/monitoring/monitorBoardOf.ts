import type {
  HiddenPort,
  LedgerRow,
  MonitorProcess,
  MonitorSnapshot,
  PinnedPort,
  PortRow,
  WatchedByProject,
} from '@goodboy/core/monitoring';
import type { Project } from '@goodboy/types';
import type { MonitorItem } from './monitorItem';
import { monitorItemsOf } from './monitorItemsOf';
import type { OwnedMount } from './ownedMountsOf';
import { portRowsOnMacOf } from './portRowsOnMacOf';
import { splitPortRows, type SplitPortRows } from './splitPortRows';
import { startedByGoodboy } from './startedByGoodboy';
import { unmatchedStarted } from './unmatchedStarted';
import { workspacePortSet } from './workspacePortSet';

type Params = {
  readonly rows: ReadonlyArray<PortRow>;
  readonly pinned: ReadonlyArray<PinnedPort>;
  readonly hidden: ReadonlyArray<HiddenPort>;
  readonly scanned: WatchedByProject;
  readonly snapshot: MonitorSnapshot | null;
  readonly ledger: ReadonlyArray<LedgerRow>;
  readonly projects: ReadonlyArray<Project>;
  readonly mounts: ReadonlyArray<OwnedMount>;
};

export type MonitorBoard = {
  readonly split: SplitPortRows;
  readonly onPageRows: ReadonlyArray<PortRow>;
  readonly allItems: ReadonlyArray<MonitorItem>;
  readonly sessionCounts: Readonly<Record<string, number>>;
  readonly processByPid: ReadonlyMap<number, MonitorProcess>;
};

export const monitorBoardOf = ({
  rows,
  pinned,
  hidden,
  scanned,
  snapshot,
  ledger,
  projects,
  mounts,
}: Params): MonitorBoard => {
  const split = splitPortRows({
    rows,
    pinned,
    hidden,
    workspacePorts: workspacePortSet({ scanned }),
  });
  const processByPid = new Map<number, MonitorProcess>();
  for (const process of snapshot?.processes ?? []) {
    processByPid.set(process.pid, process);
  }
  const ledgerBySpawn = new Map(ledger.map((entry) => [entry.spawnId, entry]));
  const started = unmatchedStarted({
    started: startedByGoodboy({ snapshot, ledger, projects, mounts }),
    rows,
  });
  const onPageRows = portRowsOnMacOf({ split });
  const allItems = monitorItemsOf({
    ports: onPageRows,
    started,
    processByPid,
    ledgerBySpawn,
    mounts,
  });
  const sessionCounts: Record<string, number> = {};
  for (const item of allItems) {
    const sessionId = item.mount?.sessionId;
    if (sessionId !== undefined) {
      sessionCounts[sessionId] = (sessionCounts[sessionId] ?? 0) + 1;
    }
  }
  return { split, onPageRows, allItems, sessionCounts, processByPid };
};
