import { useAppStore } from '../../store';

export const restoreShellPanel = (): void => {
  useAppStore.getState().restoreDock();
};
