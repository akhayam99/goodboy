import type { HiddenPortSource } from '@goodboy/core/monitoring';

export type { SetFn, GetFn } from '../../slice-types';

export type PinPortParams = {
  readonly port: number;
  readonly description: string;
};

export type UnpinPortParams = {
  readonly port: number;
};

export type HidePortParams = {
  readonly port: number;
  readonly source: HiddenPortSource;
};

type StopOutcome = 'stopped' | 'still-running' | 'refused';

export type StopResult = {
  readonly outcome: StopOutcome;
  readonly reason: string | null;
};

export type StopProgress = 'stopping' | 'still-running';

export type MonitorHistory = {
  readonly cpu: ReadonlyArray<number>;
  readonly memory: ReadonlyArray<number>;
};

export type PendingStop = {
  readonly pid: number;
  readonly birthId: string | null;
  readonly spawnId: string | null;
  readonly name: string;
  readonly startedAt: number;
  readonly endsAt: number;
};

export type LastStop = {
  readonly name: string;
  readonly at: number;
};

export type ScheduleStopParams = {
  readonly pid: number;
  readonly spawnId: string | null;
  readonly name: string;
};

export type PendingStopParams = {
  readonly pid: number;
};

export type StopProcessParams = {
  readonly pid: number;
  readonly birthId: string | null;
  readonly isForced: boolean;
};

export type StopGoodboyRowParams = {
  readonly spawnId: string;
  readonly birthId: string | null;
};

export type StopLeftoversParams = {
  readonly pids: ReadonlyArray<number>;
};
