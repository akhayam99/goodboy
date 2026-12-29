import { beforeTimeUp } from '../beforeTimeUp';
import { trackerFailureOf } from '../trackerFailureOf';
import type { TrackerFailure } from '../types';

type Read<Found> = {
  readonly found: ReadonlyArray<Found>;
  readonly isPartial: boolean;
  readonly unread: TrackerFailure | null;
};

type PlaceParams = {
  readonly place: string;
};

type Params<Found> = {
  readonly places: ReadonlyArray<string>;
  readonly read: (params: PlaceParams) => Promise<ReadonlyArray<Found>>;
  readonly pageSize: number;
  readonly timeUp: Promise<void>;
};

const MAX_PLACES = 6;

export const readPlaces = async <Found>({
  places,
  read,
  pageSize,
  timeUp,
}: Params<Found>): Promise<Read<Found>> => {
  const settled = await Promise.allSettled(
    places.slice(0, MAX_PLACES).map((place) => beforeTimeUp({ read: read({ place }), timeUp })),
  );
  const pages = settled.flatMap((page) => (page.status === 'fulfilled' ? [page.value] : []));
  const failed = settled.find((page) => page.status === 'rejected');
  if (pages.length === 0 && failed !== undefined) {
    throw failed.reason;
  }
  return {
    found: pages.flat(),
    isPartial: places.length > MAX_PLACES || pages.some((page) => page.length >= pageSize),
    unread: failed === undefined ? null : trackerFailureOf({ error: failed.reason }),
  };
};
