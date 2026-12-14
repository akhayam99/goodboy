import { AVAILABLE_CHECK_MS, nextAvailabilityCheckMs } from '@goodboy/core/providers';
import type { AppStore } from '../../store';

type Params = {
  readonly availability: AppStore['providerAvailability'];
  readonly nowMs: number;
};

export const nextCheckDelayOf = ({ availability, nowMs }: Params): number => {
  const dues = Object.values(availability).flatMap((entry) =>
    entry === undefined || entry.checkedAt === null
      ? []
      : [
          entry.checkedAt +
            nextAvailabilityCheckMs({ state: entry.state, downStreak: entry.downStreak }) -
            nowMs,
        ],
  );
  return Math.max(0, dues.length === 0 ? AVAILABLE_CHECK_MS : Math.min(...dues));
};
