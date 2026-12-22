import type { MenuEntry } from '@goodboy/ui';
import type { ReadingAction } from '../../types';

type Params = {
  readonly reading: ReadonlyArray<ReadingAction>;
  readonly omit: ReadonlyArray<string>;
  readonly only: ReadonlyArray<string> | null;
};

export const readingEntriesOf = ({ reading, omit, only }: Params): ReadonlyArray<MenuEntry> => {
  const groups = new Set(
    reading
      .filter((action) => !omit.includes(action.id) && (only === null || only.includes(action.id)))
      .map((action) => action.group),
  );
  return [...groups].map((group): MenuEntry => ({ kind: 'skeleton', key: `reading:${group}` }));
};
