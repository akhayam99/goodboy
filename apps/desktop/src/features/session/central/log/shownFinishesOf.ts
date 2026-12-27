import type { IsoDateTime } from '@goodboy/types';
import type { SpineItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
};

export const shownFinishesOf = ({ items }: Params): ReadonlyMap<string, IsoDateTime> =>
  new Map(
    items.flatMap((item) => (item.kind === 'request' || item.kind === 'run' ? item.finishes : [])),
  );
