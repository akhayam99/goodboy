import { useAppStore } from '../../store';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { shellPanelsOf } from '../../store/slices/drawer/shellPanelsOf';
import {
  terminalPanelKeyFrom,
  terminalPanelEntryOf,
} from '../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';

type Params = {
  readonly key: string;
};

export const closeShellPanel = ({ key }: Params): void => {
  const state = useAppStore.getState();
  const panelKey = terminalPanelKeyFrom({ key });
  if (panelKey !== null && panelKey !== 'terminal') {
    const extra = terminalPanelEntryOf({ state, key });
    const workspaceId =
      extra === null || extra.sessionId === null
        ? state.currentWorkspaceId
        : (sessionById(state.sessions, extra.sessionId)?.workspaceId ?? state.currentWorkspaceId);
    if (extra === null || workspaceId === null) {
      return;
    }
    void state.closeTerminalPanel({ workspaceId, sessionId: extra.sessionId, panelKey });
    return;
  }
  const entry = shellPanelsOf({ state })
    .tools.flat()
    .find((panel) => panel.kind === key);
  if (entry === undefined) {
    return;
  }
  state.closeDrawerEntry({ entry });
};
