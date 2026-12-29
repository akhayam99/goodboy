import { isOffered } from './isOffered';
import type { SystemThing } from './offers';

type Needing = {
  readonly needs?: SystemThing;
};

type Params<Entry extends Needing> = {
  readonly entries: ReadonlyArray<Entry>;
};

export const offeredOnly = <Entry extends Needing>({
  entries,
}: Params<Entry>): ReadonlyArray<Entry> =>
  entries.filter(({ needs }) => needs === undefined || isOffered({ thing: needs }));
