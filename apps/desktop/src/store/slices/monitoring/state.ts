import type {
  DiskUsage,
  HiddenPort,
  LearnedPorts,
  LedgerRow,
  MonitorSnapshot,
  PinnedPort,
  WatchedPort,
} from '@goodboy/core/monitoring';
import { EMPTY_MONITOR_HISTORY } from './historyRing';
import type { LastStop, MonitorHistory, PendingStop, StopProgress } from './types';

export type MonitoringSliceState = {
  readonly monitorSnapshot: MonitorSnapshot | null;
  readonly monitorLedger: ReadonlyArray<LedgerRow>;
  readonly monitorError: string | null;
  readonly monitorCheckedAt: number | null;
  readonly monitorScanned: Readonly<Record<string, ReadonlyArray<WatchedPort>>>;
  readonly monitorPinned: ReadonlyArray<PinnedPort>;
  readonly monitorHidden: ReadonlyArray<HiddenPort>;
  readonly monitorLearned: LearnedPorts;
  readonly monitorStopping: Readonly<Record<number, StopProgress>>;
  readonly monitorSweptCount: number;
  readonly monitorHistory: MonitorHistory;
  readonly monitorHotStreaks: Readonly<Record<string, number>>;
  readonly monitorDisk: Readonly<Record<string, DiskUsage>>;
  readonly monitorDiskError: string | null;
  readonly monitorPendingStops: Readonly<Record<number, PendingStop>>;
  readonly monitorLastStop: LastStop | null;
  readonly monitorSessionCounts: Readonly<Record<string, number>>;
};

export const monitoringInitialState: MonitoringSliceState = {
  monitorSnapshot: null,
  monitorLedger: [],
  monitorError: null,
  monitorCheckedAt: null,
  monitorScanned: {},
  monitorPinned: [],
  monitorHidden: [],
  monitorLearned: {},
  monitorStopping: {},
  monitorSweptCount: 0,
  monitorHistory: EMPTY_MONITOR_HISTORY,
  monitorHotStreaks: {},
  monitorDisk: {},
  monitorDiskError: null,
  monitorPendingStops: {},
  monitorLastStop: null,
  monitorSessionCounts: {},
};
