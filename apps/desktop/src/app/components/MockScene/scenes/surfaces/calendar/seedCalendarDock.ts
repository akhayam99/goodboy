import { useAppStore } from '../../../../../../store';
import { PORTS_SNAPSHOT } from '../../u25/portsSeed';

export const seedCalendarDock = (): void => {
  useAppStore.setState({
    monitorSnapshot: PORTS_SNAPSHOT,
    monitorPinned: [{ port: 9000, description: 'Mock API' }],
  });
  useAppStore.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
};
