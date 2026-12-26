import type { MenuEntry } from '@goodboy/ui';

type Params = {
  readonly entries: ReadonlyArray<MenuEntry>;
  readonly related: ReadonlyArray<MenuEntry>;
};

export const withRelatedEntry = ({ entries, related }: Params): ReadonlyArray<MenuEntry> => {
  if (related.length === 0) {
    return entries;
  }
  const end = entries.findIndex((entry) => entry.kind === 'separator');
  return end === -1
    ? [...entries, ...related]
    : [...entries.slice(0, end), ...related, ...entries.slice(end)];
};
