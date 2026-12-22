import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { toggleBrowserDock } from '../../../browser/toggleBrowserDock';
import { toggleTerminalDock } from '../../../terminal/toggleTerminalDock';
import type { RailToolId } from './sessionTools';

type Params = {
  readonly pane: RailToolId;
  readonly sessionId: SessionId | null;
};

export const toggleRailTool = ({ pane, sessionId }: Params): void => {
  const state = useAppStore.getState();
  if (pane === 'terminal') {
    toggleTerminalDock({ isToggle: true });
    return;
  }
  if (pane === 'browser') {
    toggleBrowserDock({ isToggle: true });
    return;
  }
  if (pane === 'monitoring') {
    state.toggleDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    return;
  }
  if (pane === 'assistant') {
    state.toggleDrawer({ kind: 'assistant', sessionId: null, payload: null });
    return;
  }
  state.toggleDrawer({ kind: 'ask', sessionId, payload: null });
};
