import type { MenuEntry } from '@goodboy/ui';
import type { ReadingAction } from '../../types';

type Params = {
  readonly reading: ReadonlyArray<ReadingAction>;
  readonly omit: ReadonlyArray<string>;
};

export const readingEntriesOf = ({ reading, omit }: Params): ReadonlyArray<MenuEntry> => {
  const groups = new Set(
    reading
      .filter((action) => action.placement !== 'palette' && !omit.includes(action.id))
      .map((action) => action.group),
  );
  return [...groups].map((group): MenuEntry => ({ kind: 'skeleton', key: `reading:${group}` }));
};
