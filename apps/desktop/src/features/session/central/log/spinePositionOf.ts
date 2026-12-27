import type { SpineItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
  readonly itemId: string;
};

export const spinePositionOf = ({ items, itemId }: Params): number | null => {
  const index = items.filter((item) => item.kind !== 'day').findIndex(({ id }) => id === itemId);
  return index === -1 ? null : index + 1;
};
