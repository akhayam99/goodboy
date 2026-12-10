import { openSettings } from './openSettings';
import { WORKFLOWS_PAGE_SECTION } from './workflowsPage';

export const openWorkflowsPage = (): void => {
  openSettings({ scope: 'workspace', section: WORKFLOWS_PAGE_SECTION, door: true });
};
