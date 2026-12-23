import type { DiffThread } from '../components/DiffView/types';

type Params = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly allPaths: ReadonlyArray<string> | null;
};

const NO_THREADS: ReadonlyArray<DiffThread> = [];

export const goneThreadsOf = ({ threads, allPaths }: Params): ReadonlyArray<DiffThread> => {
  if (allPaths === null) {
    return NO_THREADS;
  }
  const known = new Set(allPaths);
  return threads
    .filter((thread) => !known.has(thread.filePath))
    .map((thread): DiffThread => ({ ...thread, isOutdated: true }));
};
