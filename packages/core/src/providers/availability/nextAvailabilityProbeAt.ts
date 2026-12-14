import type { ProviderAvailabilityState } from './types';

export const HEALTHY_CHECK_MS = 15 * 60_000;

export const RESET_MARGIN_MS = 30_000;

export const STALE_CHECK_MS = 5 * 60_000;

export const FOCUS_THROTTLE_MS = 60_000;

type Params = Readonly<{
  state: ProviderAvailabilityState;
  resetAtMs: number | null;
  nowMs: number;
}>;

export const nextAvailabilityProbeAt = ({ state, resetAtMs, nowMs }: Params): number | null => {
  if (state === 'signed-out') {
    return null;
  }
  if ((state === 'quota' || state === 'rate-limited') && resetAtMs !== null && resetAtMs > nowMs) {
    return resetAtMs + RESET_MARGIN_MS;
  }
  return nowMs + HEALTHY_CHECK_MS;
};

type StaleParams = Readonly<{
  checkedAt: number | null;
  nowMs: number;
}>;

export const isAvailabilityStale = ({ checkedAt, nowMs }: StaleParams): boolean =>
  checkedAt === null || nowMs - checkedAt > STALE_CHECK_MS;
