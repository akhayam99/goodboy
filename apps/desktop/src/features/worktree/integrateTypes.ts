export type IntegrateCandidateParams = {
  readonly worktreePath: string;
  readonly candidateId: string;
  readonly candidateSha: string;
  readonly expectedHead: string;
  readonly shouldRebase?: boolean;
};

export type IntegratedWorktreeCandidate = {
  readonly sha: string;
  readonly landing: 'commits' | 'workingTree';
  readonly notSigned?: string;
};
