import type { CallPresenceSnapshot } from '@goodboy/types';
import type { ActiveOffer } from './callOfferStore';

type Params = {
  readonly active: ActiveOffer;
  readonly snapshot: CallPresenceSnapshot | null;
};

export const isOfferedCallOver = ({ active, snapshot }: Params): boolean => {
  if (snapshot === null || !snapshot.isWatching) {
    return true;
  }
  return !snapshot.families.some(
    (family) => family.family === active.family && family.phase === 'present',
  );
};
