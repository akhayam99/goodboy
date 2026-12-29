type KeyParams<T> = {
  readonly item: T;
};

type Params<T> = {
  readonly items: ReadonlyArray<T>;
  readonly held: ReadonlyArray<string> | null;
  readonly keyOf: (params: KeyParams<T>) => string;
};

export const heldOrderOf = <T>({ items, held, keyOf }: Params<T>): ReadonlyArray<T> => {
  if (held === null) {
    return items;
  }
  const places = new Map(held.map((key, index) => [key, index]));
  const placeOf = ({ item }: KeyParams<T>): number =>
    places.get(keyOf({ item })) ?? Number.POSITIVE_INFINITY;
  const known = items
    .filter((item) => placeOf({ item }) !== Number.POSITIVE_INFINITY)
    .sort((left, right) => placeOf({ item: left }) - placeOf({ item: right }));
  return [...known, ...items.filter((item) => placeOf({ item }) === Number.POSITIVE_INFINITY)];
};
