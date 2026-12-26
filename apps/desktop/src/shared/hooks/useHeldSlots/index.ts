import { useState } from 'react';
import type { HeldMode } from './heldMode';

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
  readonly mode: HeldMode;
};

type Frozen<Item> = {
  readonly keys: ReadonlyArray<string>;
  readonly seen: ReadonlyMap<string, Item>;
};

type Held<Item> = {
  readonly slots: ReadonlyArray<HeldSlot<Item>>;
  readonly hasDeferred: boolean;
};

type SnapshotParams<Item> = Pick<Params<Item>, 'items' | 'keyOf'>;

const snapshotOf = <Item>({ items, keyOf }: SnapshotParams<Item>): Frozen<Item> => ({
  keys: items.map((item) => keyOf({ item })),
  seen: new Map(items.map((item) => [keyOf({ item }), item])),
});

type GrowParams<Item> = SnapshotParams<Item> & {
  readonly frozen: Frozen<Item>;
};

const grownOf = <Item>({ frozen, items, keyOf }: GrowParams<Item>): Frozen<Item> => {
  const arrived = snapshotOf({
    items: items.filter((item) => !frozen.seen.has(keyOf({ item }))),
    keyOf,
  });
  return arrived.keys.length === 0
    ? frozen
    : {
        keys: [...frozen.keys, ...arrived.keys],
        seen: new Map([...frozen.seen, ...arrived.seen]),
      };
};

export const useHeldSlots = <Item>({ items, keyOf, mode }: Params<Item>): Held<Item> => {
  const [stored, setStored] = useState<Frozen<Item> | null>(null);
  const isHeld = mode !== 'free';
  const base = stored ?? snapshotOf({ items, keyOf });
  const frozen = mode === 'own' ? grownOf({ frozen: base, items, keyOf }) : base;
  if (isHeld && frozen !== stored) {
    setStored(frozen);
  }
  if (!isHeld && stored !== null) {
    setStored(null);
  }
  if (!isHeld) {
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
