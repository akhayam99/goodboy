import type { MenuEntry, MenuItemEntry } from './menuTypes';

type Params = {
  readonly entries: ReadonlyArray<MenuEntry>;
};

type ItemParams = {
  readonly item: MenuItemEntry;
};

const withChoices = ({ item }: ItemParams): ReadonlyArray<MenuItemEntry> => {
  if (item.choicesOf === undefined) {
    return [item];
  }
  const choices = item.choicesOf();
  return choices.length === 0 ? [] : [{ ...item, choices }];
};

export const menuEntriesWithChoices = ({ entries }: Params): ReadonlyArray<MenuEntry> =>
  entries.flatMap((entry): ReadonlyArray<MenuEntry> => {
    if (entry.kind === 'item') {
      return withChoices({ item: entry });
    }
    return entry.kind === 'group'
      ? [{ ...entry, items: entry.items.flatMap((item) => withChoices({ item })) }]
      : [entry];
  });
