import type { WorkspaceGitStatus } from '@goodboy/types';

type Params = {
  readonly state: WorkspaceGitStatus['state'];
};

export const aGitStatusOf = ({ state }: Params): WorkspaceGitStatus => ({
  state,
  branch: null,
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'rev-list-failed' },
  workingTree: { kind: 'unknown', reason: 'status-read-failed' },
  upstream: null,
  inProgress: null,
});
