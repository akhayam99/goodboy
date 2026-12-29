import { inspectRepoTrust } from './inspectRepoTrust';
import { readTrustEntries } from './readTrustEntries';

type Params = {
  readonly path: string;
};

export type SetupTrust = 'trusted' | 'waits' | 'outside';

export const readSetupTrust = async ({ path }: Params): Promise<SetupTrust> => {
  const { repoKey, isOutside } = await inspectRepoTrust({ path });
  if (isOutside) {
    return 'outside';
  }
  const { entries } = await readTrustEntries();
  const latest = entries.filter((entry) => entry.repoKey === repoKey).at(-1);
  return latest?.isTrusted === true ? 'trusted' : 'waits';
};
