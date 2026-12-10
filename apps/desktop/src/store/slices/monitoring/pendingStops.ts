import type { PendingStop } from './types';

export const STOP_WAIT_MS = 5_000;

type PendingState = {
  readonly monitorPendingStops: Readonly<Record<number, PendingStop>>;
};

type AddParams = {
  readonly stop: PendingStop;
};

type RemoveParams = {
  readonly pid: number;
};

export const withPendingStop =
  ({ stop }: AddParams) =>
  (state: PendingState) => ({
    monitorPendingStops: { ...state.monitorPendingStops, [stop.pid]: stop },
  });

export const withoutPendingStop =
  ({ pid }: RemoveParams) =>
  (state: PendingState) => ({
    monitorPendingStops: Object.fromEntries(
      Object.entries(state.monitorPendingStops).filter(([key]) => Number(key) !== pid),
    ),
  });
