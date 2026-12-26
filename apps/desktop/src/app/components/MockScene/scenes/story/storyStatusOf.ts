import type { WorktreeStatus } from '@goodboy/types';

type Params = {
  readonly branch: string;
  readonly head: string;
};

export const storyStatusOf = ({ branch, head }: Params): WorktreeStatus => ({
  branch,
  head,
  headSubject: 'Record the provider event on every credit',
  upstream: `origin/${branch}`,
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
});
