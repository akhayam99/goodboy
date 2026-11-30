import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { leaveStudio } from '../../../store/slices/navigation/leaveStudio';
import { toggleBrowserDock } from '../../browser/toggleBrowserDock';
import { toggleTerminalDock } from '../../terminal/toggleTerminalDock';
import type { ClusterPane } from './clusterPane';

type Params = {
  readonly sessionId: SessionId;
  readonly pane: ClusterPane;
};

export const togglePane = ({ sessionId, pane }: Params): void => {
  switch (pane) {
    case 'terminal':
      toggleTerminalDock({ isToggle: true });
      return;
    case 'browser':
      toggleBrowserDock({ isToggle: true });
      return;
    case 'monitoring':
      useAppStore.getState().toggleDrawer({ kind: 'monitoring', sessionId: null, payload: null });
      return;
    case 'scripts': {
      if (useAppStore.getState().appStudio === null) {
        useAppStore.getState().toggleDrawer({ kind: 'scripts', sessionId, payload: null });
        return;
      }
      leaveStudio({ get: useAppStore.getState });
      useAppStore.getState().openDrawer({ kind: 'scripts', sessionId, payload: null });
      return;
    }
    default: {
      const exhaustive: never = pane;
      return exhaustive;
    }
  }
};
