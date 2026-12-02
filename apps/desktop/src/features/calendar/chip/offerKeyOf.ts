import type { CallPresenceFamily } from '@goodboy/types';

type Params = {
  readonly family: Pick<CallPresenceFamily, 'family' | 'episode' | 'startedAtMs'>;
};

export const offerKeyOf = ({ family }: Params): string =>
  `${family.family}:${family.episode}:${family.startedAtMs}`;
