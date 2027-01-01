import { openWorkspacePage } from '../../../../workspace/openWorkspacePage';
import { ADD_PROJECT_SECTION_ID } from '../../../../workspace/workspaceAddressOf';

export const openAddProject = (): void => {
  openWorkspacePage({ section: ADD_PROJECT_SECTION_ID });
};
