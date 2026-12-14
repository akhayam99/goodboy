import type { ProviderAvailabilityState } from './types';

type Params = Readonly<{
  state: ProviderAvailabilityState;
}>;

export const isProviderUsable = ({ state }: Params): boolean =>
  state === 'available' || state === 'unknown';
