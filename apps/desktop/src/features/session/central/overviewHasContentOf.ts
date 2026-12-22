import type { BranchEntry } from './branches/branchStoryOf';

type Params = {
  readonly entries: ReadonlyArray<BranchEntry>;
  readonly hasFolders: boolean;
  readonly hasUnassignedNotes: boolean;
  readonly hasClosedWorktree: boolean;
};

type EntryParams = {
  readonly entry: BranchEntry;
};

const isWorkedOn = ({ entry }: EntryParams): boolean => {
  const { fact } = entry;
  return fact.request !== null || fact.liveCount > 0 || (fact.status?.ahead ?? 0) > 0;
};

export const overviewHasContentOf = ({
  entries,
  hasFolders,
  hasUnassignedNotes,
  hasClosedWorktree,
}: Params): boolean =>
  hasFolders ||
  hasUnassignedNotes ||
  hasClosedWorktree ||
  entries.some((entry) => isWorkedOn({ entry }));
