import type { DiffThread } from '../components/DiffView/types';

type Params = {
  readonly threads: ReadonlyArray<DiffThread>;
};

export const threadsByFileOf = ({
  threads,
}: Params): ReadonlyMap<string, ReadonlyArray<DiffThread>> => {
  const byFile = new Map<string, Array<DiffThread>>();
  for (const thread of threads) {
    byFile.set(thread.filePath, [...(byFile.get(thread.filePath) ?? []), thread]);
  }
  return byFile;
};
