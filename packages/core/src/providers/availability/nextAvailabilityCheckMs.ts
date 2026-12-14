import type { ProviderAvailabilityState } from './types';

export const AVAILABLE_CHECK_MS = 5 * 60_000;

export const FIRST_RECHECK_MS = 30_000;

export const MAX_RECHECK_MS = 5 * 60_000;

type Params = Readonly<{
  state: ProviderAvailabilityState;
  downStreak: number;
}>;

export const nextAvailabilityCheckMs = ({ state, downStreak }: Params): number => {
  if (state === 'available' || state === 'unknown') {
    return AVAILABLE_CHECK_MS;
  }
  const doublings = Math.max(0, downStreak - 1);
  return Math.min(MAX_RECHECK_MS, FIRST_RECHECK_MS * 2 ** doublings);
};
