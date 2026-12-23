import type { FileDiff } from '@goodboy/types';

type Params = {
  readonly previous: ReadonlyArray<FileDiff>;
  readonly next: ReadonlyArray<FileDiff>;
  readonly changed: ReadonlySet<string>;
};

export const keepUnchangedFiles = ({
  previous,
  next,
  changed,
}: Params): ReadonlyArray<FileDiff> => {
  const before = new Map(previous.map((file) => [file.path, file] as const));
  return next.map((file) => (changed.has(file.path) ? file : (before.get(file.path) ?? file)));
};
