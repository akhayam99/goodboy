import { useAppStore } from '../../store';
import { WORKFLOWS_TAB_PLACE } from '../workflows/workflowsPlace';

export const openWorkflowsPage = (): void => {
  useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE, mode: 'replace' });
};
