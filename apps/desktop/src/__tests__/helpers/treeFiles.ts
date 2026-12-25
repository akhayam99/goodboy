import { existsSync, readdirSync, statSync, type Dirent } from 'fs';
import { join } from 'path';
import { plantedPathOf } from './plantedPathOf';

type DirectoryParams = {
  readonly directory: string;
};

type Params = DirectoryParams & {
  readonly skipped: ReadonlySet<string>;
};

type Entry = {
  readonly name: string;
  readonly isFolder: boolean;
};

type EntryParams = DirectoryParams & {
  readonly entry: Dirent;
};

const listed = new Map<string, ReadonlyArray<Entry>>();

const entryOf = ({ directory, entry }: EntryParams): Entry => ({
  name: entry.name,
  isFolder: entry.isSymbolicLink()
    ? statSync(join(directory, entry.name)).isDirectory()
    : entry.isDirectory(),
});

const readEntries = ({ directory }: DirectoryParams): ReadonlyArray<Entry> =>
  existsSync(directory)
    ? readdirSync(directory, { withFileTypes: true }).map((entry) => entryOf({ directory, entry }))
    : [];

const entriesOf = ({ directory }: DirectoryParams): ReadonlyArray<Entry> => {
  const known = listed.get(directory);
  if (known !== undefined) {
    return known;
  }
  const real = readEntries({ directory });
  const names = new Set(real.map(({ name }) => name));
  const planted = plantedPathOf({ path: directory });
  const added = planted === null ? [] : readEntries({ directory: planted });
  const entries = [...real, ...added.filter(({ name }) => !names.has(name))];
  listed.set(directory, entries);
  return entries;
};

export const treeFiles = ({ directory, skipped }: Params): ReadonlyArray<string> =>
  entriesOf({ directory }).flatMap(({ name, isFolder }) => {
    if (skipped.has(name)) {
      return [];
    }
    const full = join(directory, name);
    return isFolder ? treeFiles({ directory: full, skipped }) : [full];
  });
