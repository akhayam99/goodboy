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
  const [fresh] = await Promise.allSettled([inspectRepoTrust({ path, isNewFolder: true })]);
  const [now] = await Promise.allSettled([inspectRepoTrust({ path })]);
  if (fresh.status === 'rejected' || now.status === 'rejected') {
    return null;
  }
  const isAsShown = now.value.digest === inspection.digest;
  return isAsShown && !fresh.value.isOutside ? fresh.value.digest : null;
};

export const decideRepoTrust = async ({ path, inspection, isTrusted }: Params): Promise<void> => {
  const { repoKey, digest } = inspection;
  if (digest === null) {
    return;
  }
  const ofANewFolder = await digestOfANewFolder({ path, inspection });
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
