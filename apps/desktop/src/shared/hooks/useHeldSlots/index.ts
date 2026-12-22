import { useState } from 'react';

export type HeldSlot<Item> = {
  readonly item: Item;
  readonly isGone: boolean;
};

type KeyParams<Item> = {
  readonly item: Item;
};

type Params<Item> = {
  readonly items: ReadonlyArray<Item>;
  readonly keyOf: (params: KeyParams<Item>) => string;
  readonly isHeld: boolean;
};

type Frozen<Item> = {
  readonly keys: ReadonlyArray<string>;
  readonly seen: ReadonlyMap<string, Item>;
};

type Held<Item> = {
  readonly slots: ReadonlyArray<HeldSlot<Item>>;
  readonly hasDeferred: boolean;
};

export const useHeldSlots = <Item>({ items, keyOf, isHeld }: Params<Item>): Held<Item> => {
  const [frozen, setFrozen] = useState<Frozen<Item> | null>(null);
  if (isHeld && frozen === null) {
    setFrozen({
      keys: items.map((item) => keyOf({ item })),
      seen: new Map(items.map((item) => [keyOf({ item }), item])),
    });
  }
  if (!isHeld && frozen !== null) {
    setFrozen(null);
  }
  if (!isHeld || frozen === null) {
    return { slots: items.map((item) => ({ item, isGone: false })), hasDeferred: false };
  }
  const current = new Map(items.map((item) => [keyOf({ item }), item]));
  const slots = frozen.keys.flatMap((key) => {
    const live = current.get(key);
    if (live !== undefined) {
      return [{ item: live, isGone: false }];
    }
    const last = frozen.seen.get(key);
    return last === undefined ? [] : [{ item: last, isGone: true }];
  });
  const hasDeferred = items.some((item) => !frozen.seen.has(keyOf({ item })));
  return { slots, hasDeferred };
};
