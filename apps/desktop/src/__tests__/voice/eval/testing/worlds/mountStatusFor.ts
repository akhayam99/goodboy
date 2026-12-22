import type { WorktreeStatus } from '@goodboy/types';
import type { MountSpec } from './mountSpec';

type Params = {
  readonly spec: MountSpec;
};

export const mountStatusFor = ({ spec }: Params): WorktreeStatus => {
  const unmerged = spec.unmerged ?? 0;
  return {
    branch: spec.branch,
    head: 'c0ffee1',
    headSubject: 'Retry webhooks',
    upstream: `origin/${spec.branch}`,
    upstreamDistance: { kind: 'known', ahead: spec.unpushed, behind: 0 },
    mainDistance: { kind: 'known', ahead: spec.ahead, behind: spec.behind },
    workingTree: {
      kind: 'known',
      staged: 0,
      unstaged: 0,
      untracked: 0,
      unmerged,
      changed: unmerged,
    },
    inProgress: spec.isRebasing === true ? 'rebase' : null,
  };
};
