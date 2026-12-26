import type { ProviderLimits } from '@goodboy/types';

type Params = {
  readonly limits: ProviderLimits | undefined;
};

export const weekLeftOf = ({ limits }: Params): number | null => {
  const used = limits?.windows.find((window) => window.kind === 'weekly')?.usedFraction ?? null;
  return used === null ? null : Math.max(0, Math.min(100, Math.round((1 - used) * 100)));
};
