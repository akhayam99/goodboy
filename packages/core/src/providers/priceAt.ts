import type { ModelPrice } from '@goodboy/types';

type Params = {
  readonly price: ModelPrice;
  readonly at: number;
};

export const priceAt = ({ price, at }: Params): ModelPrice => {
  const changes = price.changes;
  if (changes == null) {
    return price;
  }
  let current = price;
  let latest = Number.NEGATIVE_INFINITY;
  for (const change of changes) {
    const from = Date.parse(change.from);
    if (from <= at && from > latest) {
      latest = from;
      current = {
        ...price,
        inputPerMtok: change.inputPerMtok,
        outputPerMtok: change.outputPerMtok,
        cachedInputPerMtok: change.cachedInputPerMtok,
      };
    }
  }
  return current;
};
