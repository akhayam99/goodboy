import { inspectRepoTrust } from './inspectRepoTrust';
import { SETUP_DIGEST } from './repoTrustKeys';
import { saveTrustEntries } from './saveTrustEntries';

type Params = {
  readonly path: string;
};

export const trustSetup = async ({ path }: Params): Promise<void> => {
  const { repoKey, isOutside } = await inspectRepoTrust({ path });
  if (isOutside) {
    return;
  }
  await saveTrustEntries({
    change: ({ entries }) => [
      ...entries.filter((entry) => entry.repoKey !== repoKey || entry.digest !== SETUP_DIGEST),
      { repoKey, digest: SETUP_DIGEST, isTrusted: true },
    ],
  });
};
