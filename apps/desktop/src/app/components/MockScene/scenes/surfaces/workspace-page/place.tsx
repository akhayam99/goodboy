import { WorkspacePageScene } from './WorkspacePageScene';

export const WORKSPACE_PAGE_SCENES = {
  'workspace-page': () => <WorkspacePageScene tab="projects" />,
  'workspace-page-models': () => <WorkspacePageScene tab="models" />,
};
