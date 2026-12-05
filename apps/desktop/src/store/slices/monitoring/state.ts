import type {
  HiddenPort,
  LearnedPorts,
  LedgerRow,
  MonitorSnapshot,
  PinnedPort,
  WatchedPort,
} from '@goodboy/core/monitoring';
import type { StopProgress } from './types';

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
};
