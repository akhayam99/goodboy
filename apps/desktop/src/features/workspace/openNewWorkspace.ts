import { useAppStore } from '../../store';

export const openNewWorkspace = (): void => {
  useAppStore.getState().navigate({ studio: { kind: 'addWorkspace' } });
};
