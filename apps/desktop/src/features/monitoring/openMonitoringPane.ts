import { useAppStore } from '../../store';

export const openMonitoringPane = (): void => {
  useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
};
