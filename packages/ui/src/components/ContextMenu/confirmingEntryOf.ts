import type { MenuItemEntry } from './menuTypes';

type Params = {
  readonly items: ReadonlyArray<MenuItemEntry>;
  readonly key: string | null;
};

export const confirmingEntryOf = ({ items, key }: Params): MenuItemEntry | null =>
  [...items, ...items.flatMap((entry) => entry.children ?? [])].find(
    (entry) => entry.key === key,
  ) ?? null;
