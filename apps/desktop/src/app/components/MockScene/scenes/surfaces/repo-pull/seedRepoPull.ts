import {
  brandId,
  type BaseDivergence,
  type IsoDateTime,
  type Project,
  type ProjectId,
} from '@goodboy/types';
import { SETTING_SIDEBAR_HIDDEN } from '../../../../../../features/settings/settings';
import { useAppStore } from '../../../../../../store';
import type { RepoPull } from '../../../../../../store/slices/repo-divergence/state';
import { WORKSPACE_ID } from '../../BoardScene';
import { REPO_PULL_SEEDS, type RepoPullVariant, type RepoSeed } from './repoPullSeeds';

type Params = {
  readonly variant: RepoPullVariant;
};

type SeedParams = {
  readonly seed: RepoSeed;
};

const reportOf = ({ seed }: SeedParams): BaseDivergence => {
  const ahead = seed.ahead ?? 0;
  const behindState = ahead > 0 ? 'diverged' : 'behind';
  return {
    state: seed.behind === 0 ? 'up-to-date' : behindState,
    base: 'main',
    upstream: 'origin/main',
    ahead,
    behind: seed.behind,
    checkoutBranch: seed.checkoutBranch ?? 'main',
    uncommitted: 0,
    message: null,
  };
};

export const seedRepoPull = ({ variant }: Params): void => {
  const state = useAppStore.getState();
  const [base] = state.projects;
  if (base === undefined) {
    return;
  }
  const knownByName = new Map(state.projects.map((project) => [project.name, project]));
  const projects: Array<Project> = [];
  const repoDivergence: Record<ProjectId, BaseDivergence> = {};
  const repoPull: Record<ProjectId, RepoPull> = {};
  for (const seed of REPO_PULL_SEEDS[variant]) {
    const known = knownByName.get(seed.name);
    const id = known?.id ?? brandId<ProjectId>({ value: `mock-repo-pull-${seed.name}` });
    projects.push({
      ...(known ?? base),
      id,
      name: seed.name,
      ...(seed.isStarred === true && {
        starredAt: brandId<IsoDateTime>({ value: base.createdAt }),
      }),
    });
    repoDivergence[id] = reportOf({ seed });
    if (seed.pull !== undefined) {
      repoPull[id] = seed.pull;
    }
  }
  useAppStore.setState({
    projects,
    repoDivergence,
    repoPull,
    repoCheckedAt: { ...state.repoCheckedAt, [WORKSPACE_ID]: Date.now() },
    checkRepoDivergence: async () => 'skipped',
    pullRepoBases: async () => [],
    ...(variant === 'bar' && {
      settings: { ...state.settings, [SETTING_SIDEBAR_HIDDEN]: '1' },
    }),
  });
};
