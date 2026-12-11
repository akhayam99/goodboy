import type { ClusterPane } from '../../../../../features/session/panes/clusterPane';
import { toggleBrowserDock } from '../../../../../features/browser/toggleBrowserDock';
import { toggleTerminalDock } from '../../../../../features/terminal/toggleTerminalDock';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly pane: ClusterPane;
};

export const openClusterPane = ({ pane }: Params): void => {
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
    default: {
      const exhaustive: never = pane;
      return exhaustive;
    }
  }
};
