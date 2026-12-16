import type { SpineItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly limit: number;
};

export type SpinePage = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly count: number;
};

export const spinePageOf = ({ items, limit }: Params): SpinePage => {
  const count = items.filter((item) => item.kind !== 'day').length;
  const kept: SpineItem[] = [];
  let seen = 0;
  for (const item of items) {
    if (item.kind !== 'day') {
      if (seen >= limit) {
        break;
      }
      seen += 1;
    }
    kept.push(item);
  }
  while (kept.length > 0 && kept[kept.length - 1]?.kind === 'day') {
    kept.pop();
  }
  return { items: kept, count };
};
