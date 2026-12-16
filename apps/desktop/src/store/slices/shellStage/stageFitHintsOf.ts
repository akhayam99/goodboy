import type { SessionId } from '@goodboy/types';
import { openPaneOf } from '../../../features/session/panes/openPaneOf';
import { SETTING_SIDEBAR_HIDDEN } from '../../../features/settings/settings';
import type { AppState } from '../../types';

type OpenPaneState = Parameters<typeof openPaneOf>[0]['state'];

type Params = {
  readonly state: OpenPaneState & Pick<AppState, 'settings'>;
  readonly sessionId: SessionId | null;
};

export type StageFitHints = {
  readonly isTerminalOpen: boolean;
  readonly isSidebarShown: boolean;
};

export const stageFitHintsOf = ({ state, sessionId }: Params): StageFitHints => ({
  isTerminalOpen: sessionId !== null && openPaneOf({ state, sessionId }) === 'terminal',
  isSidebarShown: state.settings[SETTING_SIDEBAR_HIDDEN] !== '1',
});
