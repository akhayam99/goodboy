import type { LeadEditFile } from '@goodboy/types';

type Params = {
  readonly files: ReadonlyArray<LeadEditFile>;
};

export type LeadEditPath = Readonly<{
  name: string;
  folder: string;
  full: string;
  added: number;
  removed: number;
}>;

export const leadEditPathOf = ({ files }: Params): LeadEditPath => {
  const added = files.reduce((total, file) => total + file.added, 0);
  const removed = files.reduce((total, file) => total + file.removed, 0);
  const only = files[0];
  if (files.length !== 1 || only === undefined) {
    return { name: `${files.length} files`, folder: '', full: '', added, removed };
  }
  const slash = only.path.lastIndexOf('/');
  return {
    name: only.path.slice(slash + 1),
    folder: slash < 0 ? '' : only.path.slice(0, slash),
    full: only.path,
    added,
    removed,
  };
};
