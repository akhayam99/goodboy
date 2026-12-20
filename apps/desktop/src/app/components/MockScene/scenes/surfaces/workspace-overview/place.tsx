import { WorkspaceOverviewScene } from './WorkspaceOverviewScene';

export const WORKSPACE_OVERVIEW_SCENES = {
  'workspace-overview': () => <WorkspaceOverviewScene mode="busy" />,
  'workspace-overview-empty': () => <WorkspaceOverviewScene mode="empty" />,
};
