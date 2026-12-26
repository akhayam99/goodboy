import type { BaseDivergence, ProjectId, WorkspaceGitStatus } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { WorkspacePageScene } from '../surfaces/workspace-page/WorkspacePageScene';

const CHECKED_AGO_MS = 2 * 60_000;

const REPORT = {
  state: 'up-to-date',
  base: 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind: 0,
  checkoutBranch: 'main',
  uncommitted: 0,
  message: null,
} as const satisfies BaseDivergence;

const GIT = {
  state: 'ready',
  branch: 'main',
  headSubject: 'Round the settlement totals',
  upstream: 'origin/main',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 3 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
} as const satisfies WorkspaceGitStatus;

const REPORT_BY_NAME: Readonly<Record<string, BaseDivergence>> = {
  'payments-api': { ...REPORT, state: 'behind', behind: 3 },
  'notify-relay': { ...REPORT, state: 'diverged', ahead: 1, behind: 2 },
  'ledger-core': { ...REPORT, state: 'behind', behind: 1, checkoutBranch: 'mara/ledger-export' },
};

const seedBehind = (): void => {
  const state = useAppStore.getState();
  const reports: Record<ProjectId, BaseDivergence> = {};
  const statuses: Record<ProjectId, WorkspaceGitStatus> = {};
  for (const project of state.projects) {
    reports[project.id] = REPORT_BY_NAME[project.name] ?? REPORT;
    statuses[project.id] = GIT;
  }
  useAppStore.setState({
    repoDivergence: reports,
    projectGitStatus: statuses,
    repoCheckedAt:
      state.currentWorkspaceId === null
        ? state.repoCheckedAt
        : { ...state.repoCheckedAt, [state.currentWorkspaceId]: Date.now() - CHECKED_AGO_MS },
    checkRepoDivergence: async () => 'skipped',
    loadProjectGitStatus: async () => undefined,
  });
};

export const RepoStatusScene = () => <WorkspacePageScene tab="projects" seed={seedBehind} />;
