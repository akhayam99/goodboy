import type { TerminalTabId } from '../../../../shared/types/terminal';
import { EMPTY_TERMINAL_PANEL_VIEW, type TerminalPanelKey } from '../state';
import type { SetFn } from '../types';

type Params = {
  readonly set: SetFn;
};

type SelectParams = {
  readonly panelKey: TerminalPanelKey;
  readonly shellId: TerminalTabId;
};

export const selectTerminalPanelShell = ({ set }: Params) => {
  return ({ panelKey, shellId }: SelectParams): void => {
    set((state) => {
      const view = state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW;
      if (view.active[panelKey] === shellId) {
        return state;
      }
      return { terminalPanelView: { ...view, active: { ...view.active, [panelKey]: shellId } } };
    });
  };
};
