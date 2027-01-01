import type { ProjectId, SessionProjectMount } from '@goodboy/types';
import type { AppState } from '../../types';

type Params = {
  readonly state: Pick<AppState, 'sessionProjectMounts'>;
  readonly projectId: ProjectId;
};

type Mounts = Readonly<Record<string, ReadonlyArray<SessionProjectMount>>>;

type SlugsParams = {
  readonly mounts: Mounts;
};

const slugsByMounts = new WeakMap<Mounts, ReadonlyMap<ProjectId, string>>();

const slugsOf = ({ mounts }: SlugsParams): ReadonlyMap<ProjectId, string> => {
  const known = slugsByMounts.get(mounts);
  if (known !== undefined) {
    return known;
  }
  const slugs = new Map<ProjectId, string>();
  for (const { projectId, repoSlug } of Object.values(mounts).flat()) {
    if (repoSlug != null && repoSlug !== '' && !slugs.has(projectId)) {
      slugs.set(projectId, repoSlug);
    }
  }
  slugsByMounts.set(mounts, slugs);
  return slugs;
};

export const projectRepoSlugOf = ({ state, projectId }: Params): string | null =>
  slugsOf({ mounts: state.sessionProjectMounts }).get(projectId) ?? null;
