import type { CleanupKept } from '../../../features/storage/cleanup/cleanupWire';
import type { CleanupDone, CleanupFailure, CleanupFileItem, CleanupStatus } from './types';

export type CleanupState = {
  readonly cleanupStatus: CleanupStatus;
  readonly cleanupFiles: ReadonlyArray<CleanupFileItem>;
  readonly cleanupKept: ReadonlyArray<CleanupKept>;
  readonly cleanupMergedMountIds: ReadonlyArray<string>;
  readonly cleanupUnticked: Readonly<Record<string, true>>;
  readonly cleanupRunning: Readonly<Record<string, true>>;
  readonly cleanupFailures: Readonly<Record<string, CleanupFailure>>;
  readonly cleanupDone: CleanupDone | null;
};

export const cleanupInitialState: CleanupState = {
  cleanupStatus: 'idle',
  cleanupFiles: [],
  cleanupKept: [],
  cleanupMergedMountIds: [],
  cleanupUnticked: {},
  cleanupRunning: {},
  cleanupFailures: {},
  cleanupDone: null,
};
