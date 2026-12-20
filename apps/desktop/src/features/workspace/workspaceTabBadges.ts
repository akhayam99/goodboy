import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';

export type TabBadgeState = Pick<
  AppStore,
  'openSecurityFindings' | 'projects' | 'projectGitStatus'
>;

type Params = {
  readonly state: TabBadgeState;
  readonly workspaceId: WorkspaceId;
};

export const openFindingsCountOf = ({ state, workspaceId }: Params): number =>
  state.openSecurityFindings[workspaceId]?.length ?? 0;

export const missingFoldersCountOf = ({ state, workspaceId }: Params): number =>
  state.projects.filter(
    (project) =>
      project.workspaceId === workspaceId &&
      state.projectGitStatus[project.id]?.state === 'missing',
  ).length;
