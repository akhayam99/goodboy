import { openPaneOf } from '../../../features/session/panes/openPaneOf';
import { SETTING_SIDEBAR_HIDDEN } from '../../../features/settings/settings';
import type { AppState } from '../../types';

type Params = {
  readonly state: Pick<AppState, 'drawer' | 'currentSessionId' | 'settings'> &
    Partial<Pick<AppState, 'drawerBack'>>;
};

export type StageFitHints = {
  readonly isTerminalOpen: boolean;
  readonly isSidebarShown: boolean;
};

export const stageFitHintsOf = ({ state }: Params): StageFitHints => ({
  isTerminalOpen:
    state.currentSessionId !== null &&
    openPaneOf({ state, sessionId: state.currentSessionId }) === 'terminal',
  isSidebarShown: state.settings[SETTING_SIDEBAR_HIDDEN] !== '1',
});
