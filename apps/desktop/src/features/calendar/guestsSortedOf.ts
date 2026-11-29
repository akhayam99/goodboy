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
    .sort(
      (a, b) =>
        guestRankOf({ guest: a.guest }) - guestRankOf({ guest: b.guest }) || a.index - b.index,
    )
    .map(({ guest }) => guest);
