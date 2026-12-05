import { useAppStore } from '../../store';

export const openWorkflowStudio = (): void => {
  useAppStore.getState().navigate({ studio: { kind: 'workflow' }, mode: 'replace' });
};
