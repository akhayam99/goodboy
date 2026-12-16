import { SETTING_SIDEBAR_HIDDEN } from '../../../features/settings/settings';
import type { AppState } from '../../types';
import { selectGridTool } from '../drawer/selectGridTool';

type Params = {
  readonly state: Parameters<typeof selectGridTool>[0]['state'] & Pick<AppState, 'settings'>;
};

export type StageFitHints = {
  readonly isTerminalOpen: boolean;
  readonly isSidebarShown: boolean;
};

export const stageFitHintsOf = ({ state }: Params): StageFitHints => ({
  isTerminalOpen: selectGridTool({ state, kind: 'terminal' }) !== null,
  isSidebarShown: state.settings[SETTING_SIDEBAR_HIDDEN] !== '1',
});
