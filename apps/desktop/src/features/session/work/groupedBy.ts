type ItemParams<Item> = {
  readonly item: Item;
};

type Params<Item, Key> = {
  readonly items: ReadonlyArray<Item>;
  readonly keyOf: (params: ItemParams<Item>) => Key;
};

export const groupedBy = <Item, Key>({
  items,
  keyOf,
}: Params<Item, Key>): ReadonlyMap<Key, ReadonlyArray<Item>> => {
  const groups = new Map<Key, Array<Item>>();
  for (const item of items) {
    const key = keyOf({ item });
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [item]);
      continue;
    }
    group.push(item);
  }
  return groups;
};
