import type { SpineItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly limit: number;
};

type ItemParams = {
  readonly item: SpineItem;
};

export type SpinePage = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly count: number;
};

const isWaitingItem = ({ item }: ItemParams): boolean => {
  if (item.kind === 'request') {
    return item.work.state === 'needsYou';
  }
  return item.kind === 'run' && (item.state === 'needsYou' || item.state === 'needsApproval');
};

export const spinePageOf = ({ items, limit }: Params): SpinePage => {
  const kept: SpineItem[] = [];
  let day: SpineItem | null = null;
  let seen = 0;
  for (const item of items) {
    if (item.kind === 'day') {
      day = item;
      continue;
    }
    if (seen >= limit && isWaitingItem({ item })) {
      kept.push(...(day === null ? [] : [day]), item);
      day = null;
      continue;
    }
    seen += 1;
    if (seen > limit) {
      continue;
    }
    kept.push(...(day === null ? [] : [day]), item);
    day = null;
  }
  return { items: kept, count: seen };
};
