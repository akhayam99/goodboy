import type { RepoStatus } from '../hooks/useRepoStatus';

type Params = Partial<RepoStatus>;

export const aRepoStatus = (overrides: Params = {}): RepoStatus => ({
  rows: new Map(),
  behind: { behindCount: 0, name: '', sentence: '' },
  behindProjects: [],
  pullable: [],
  pullingCount: 0,
  refusedCount: 0,
  isChecking: false,
  checkedAt: undefined,
  recheck: () => undefined,
  pull: async () => undefined,
  ...overrides,
});
