import type { Project } from '@goodboy/types';
import { repoIdentity, type RepoIdentity } from '../../../shared/lib/repo';

type Params = {
  readonly kind: Project['kind'] | undefined;
  readonly path: string;
};

const NO_IDENTITY: RepoIdentity = { rootCommits: [], remoteUrl: null };

export const identityAt = async ({ kind, path }: Params): Promise<RepoIdentity> =>
  kind === 'folder' ? repoIdentity({ path }).catch(() => NO_IDENTITY) : repoIdentity({ path });
