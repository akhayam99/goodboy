import { openWorkspacePage } from '../../../../workspace/openWorkspacePage';

export const openWorkspaceProjects = (): void => {
  openWorkspacePage({ section: 'projects' });
};
