import { inspectRepoTrust } from './inspectRepoTrust';
import { saveTrustEntries } from './saveTrustEntries';
import type { RepoInspection } from './types';

type ShownParams = {
  readonly path: string;
  readonly inspection: RepoInspection;
};

type Params = ShownParams & {
  readonly isTrusted: boolean;
};

const digestOfANewFolder = async ({ path, inspection }: ShownParams): Promise<string | null> => {
  const fresh = await inspectRepoTrust({ path, isNewFolder: true });
  const now = await inspectRepoTrust({ path });
  const isAsShown = now.digest === inspection.digest && fresh.repoKey === inspection.repoKey;
  return isAsShown && !fresh.isOutside ? fresh.digest : null;
};

export const decideRepoTrust = async ({ path, inspection, isTrusted }: Params): Promise<void> => {
  const { repoKey, digest } = inspection;
  if (digest === null) {
    return;
  }
  const ofANewFolder = await digestOfANewFolder({ path, inspection }).catch(() => null);
  const digests = [
    ...(ofANewFolder === null || ofANewFolder === digest ? [] : [ofANewFolder]),
    digest,
  ];
  await saveTrustEntries({
    change: ({ entries }) => [
      ...entries.filter((entry) => entry.repoKey !== repoKey || !digests.includes(entry.digest)),
      ...digests.map((each) => ({ repoKey, digest: each, isTrusted })),
    ],
  });
};
