import type { FolderEntry } from './folderEntry';

type Params = {
  readonly current: ReadonlyArray<FolderEntry>;
  readonly incoming: ReadonlyArray<FolderEntry>;
  readonly replaces: number | 'all' | null;
};

export const mergeFolders = ({
  current,
  incoming,
  replaces,
}: Params): ReadonlyArray<FolderEntry> => {
  if (replaces === 'all') {
    return incoming;
  }
  const kept = current.filter((folder) => folder.pick !== replaces);
  const known = new Set(kept.map((folder) => folder.path));
  return [...kept, ...incoming.filter((folder) => !known.has(folder.path))];
};
