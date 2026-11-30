import type { CalendarGuest } from '@goodboy/types';

type Params = {
  readonly guests: ReadonlyArray<CalendarGuest>;
};

type RankParams = {
  readonly guest: CalendarGuest;
};

const guestRankOf = ({ guest }: RankParams): number => {
  if (guest.isYou) {
    return 3;
  }
  if (guest.status === 'declined') {
    return 2;
  }
  if (guest.isOrganizer) {
    return 0;
  }
  return 1;
};

export const guestsSortedOf = ({ guests }: Params): ReadonlyArray<CalendarGuest> =>
  guests
    .map((guest, index) => ({ guest, index }))
    .sort((a, b) => {
      const rankDelta = guestRankOf({ guest: a.guest }) - guestRankOf({ guest: b.guest });
      return rankDelta === 0 ? a.index - b.index : rankDelta;
    })
    .map(({ guest }) => guest);
