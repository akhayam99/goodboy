import type { ProjectBranchScan } from '../../../../../../features/worktree/branchCleanup';

type Params = {
  readonly command: string;
};

const SCAN: ProjectBranchScan = {
  userEmail: 'maya@harborline.example',
  branches: [
    {
      name: 'fix/payments-api-retry',
      sha: '3f9c1a2',
      authorEmail: 'maya@harborline.example',
      lastCommitAt: 1_700_000_000,
      location: 'gone-on-origin',
      mergeState: { kind: 'merged-via-pr' },
      isSafeToDelete: true,
      behind: 0,
    },
  ],
};

export const homeSceneAnswerOf = ({ command }: Params): ProjectBranchScan | undefined =>
  command === 'project_branches' ? SCAN : undefined;
