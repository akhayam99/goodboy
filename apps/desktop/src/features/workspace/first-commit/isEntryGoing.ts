import type { FirstCommitEntry } from '@goodboy/types';

type Params = {
  readonly entry: FirstCommitEntry;
  readonly included: ReadonlyArray<string>;
  readonly leftOut?: ReadonlyArray<string>;
};

export const isEntryGoing = ({ entry, included, leftOut = [] }: Params): boolean => {
  if (!entry.canToggle) {
    return !entry.isLeftOut;
  }
  return entry.isLeftOut ? included.includes(entry.key) : !leftOut.includes(entry.key);
};
