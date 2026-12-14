import { HEALTHY_CHECK_MS } from '@goodboy/core/providers';
import type { AppStore } from '../../store';

type Params = {
  readonly availability: AppStore['providerAvailability'];
  readonly nowMs: number;
};

export const nextCheckDelayOf = ({ availability, nowMs }: Params): number => {
  const dues = Object.values(availability).flatMap((entry) =>
    entry === undefined || entry.nextCheckAt === null ? [] : [entry.nextCheckAt - nowMs],
  );
  return Math.max(0, dues.length === 0 ? HEALTHY_CHECK_MS : Math.min(...dues));
};
