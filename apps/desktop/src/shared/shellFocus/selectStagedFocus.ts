import type { AppState } from '../../store/types';
import { stagedKeysShownOf } from '../navigation/stagedKeysShownOf';
import { panelFocusKeyOf } from '../../store/slices/drawer/panelFocusKeyOf';
import { shellPanelsOf } from '../../store/slices/drawer/shellPanelsOf';
import type { StageAddress } from '../navigation/stageAddress';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'drawer' | 'drawerBack' | 'terminalPanelView'>;
};

export const selectStagedFocus = ({ state }: Params): string | null => {
  const staged = stagedKeysShownOf({ state });
  if (staged.length === 0) {
    return null;
  }
  const kind = panelFocusKeyOf({ panels: shellPanelsOf({ state }) });
  const key = kind === 'terminal' ? (state.terminalPanelView?.focused ?? kind) : kind;
  return staged.includes(key) ? key : null;
};
