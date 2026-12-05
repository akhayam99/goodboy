import { saveTrustEntries } from './saveTrustEntries';
import type { RepoInspection } from './types';

type Params = {
  readonly inspection: RepoInspection;
  readonly isTrusted: boolean;
};

export const decideRepoTrust = async ({ inspection, isTrusted }: Params): Promise<void> => {
  const { repoKey, digest } = inspection;
  if (digest === null) {
    return;
  }
  await saveTrustEntries({
    change: ({ entries }) => [
      ...entries.filter((entry) => entry.repoKey !== repoKey || entry.digest !== digest),
      { repoKey, digest, isTrusted },
    ],
  });
};
