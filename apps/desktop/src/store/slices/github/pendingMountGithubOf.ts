import type { MountGithubState } from '../../types';
import type { MountTarget } from '../project-mounts/mountRequests';

type Params = {
  readonly mount: MountTarget;
  readonly existing: MountGithubState | undefined;
};

export const pendingMountGithubOf = ({ mount, existing }: Params): MountGithubState => ({
  mountId: mount.id,
  projectId: mount.projectId,
  revision: mount.revision,
  repository: existing?.repository ?? mount.repoSlug,
  host: existing?.host ?? null,
  branch: mount.branch,
  prs: existing?.prs ?? [],
  links: existing?.links ?? [],
  pr: existing?.pr ?? null,
  linkedIssues: existing?.linkedIssues ?? [],
  fetchedAt: existing?.fetchedAt ?? null,
  failedAt: existing?.failedAt ?? null,
  loading: true,
  error: null,
  detail: existing?.detail ?? null,
  detailFetchedAt: existing?.detailFetchedAt ?? null,
  detailLoading: existing?.detailLoading ?? false,
  detailError: existing?.detailError ?? null,
});
