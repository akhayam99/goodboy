import type { ProviderAvailabilityState } from '@goodboy/core/providers';

type Params = {
  readonly state: ProviderAvailabilityState | undefined;
};

type AvailabilityWord = {
  readonly word: string;
  readonly tone: 'danger' | 'warning';
};

const WORDS: Readonly<
  Record<Exclude<ProviderAvailabilityState, 'available' | 'unknown'>, AvailabilityWord>
> = {
  'signed-out': { word: 'Signed out', tone: 'danger' },
  quota: { word: 'Out of quota', tone: 'warning' },
  'rate-limited': { word: 'Rate limited', tone: 'warning' },
  down: { word: 'Not reachable', tone: 'warning' },
};

export const availabilityWordOf = ({ state }: Params): AvailabilityWord | null =>
  state === undefined || state === 'available' || state === 'unknown' ? null : WORDS[state];
