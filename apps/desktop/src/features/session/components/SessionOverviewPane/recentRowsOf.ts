import type { SpineItem, SpineTopItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly limit: number;
};

export const recentRowsOf = ({ items, limit }: Params): ReadonlyArray<SpineTopItem> =>
  items
    .flatMap((item): ReadonlyArray<SpineTopItem> => {
      if (item.kind === 'day') {
        return [];
      }
      return [item.kind === 'run' ? { ...item, events: [], isOpenByDefault: false } : item];
    })
    .slice(0, limit);
