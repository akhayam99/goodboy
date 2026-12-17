import { EMPTY_DRAWER_GRID, EMPTY_TERMINAL_PANEL_VIEW, type TerminalPanelKey } from '../state';
import type { SetFn } from '../types';

type Params = {
  readonly set: SetFn;
};

type FocusParams = {
  readonly panelKey: TerminalPanelKey;
};

export const focusTerminalPanel = ({ set }: Params) => {
  return ({ panelKey }: FocusParams): void => {
    set((state) => {
      const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
      const view = state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW;
      const focused = panelKey === 'terminal' ? null : panelKey;
      const isFocused = grid.focus.at === 'tool' && grid.focus.kind === 'terminal';
      if (isFocused && view.focused === focused) {
        return state;
      }
      return {
        drawerGrid: {
          ...grid,
          used: [...grid.used.filter((kind) => kind !== 'terminal'), 'terminal'],
          focus: { at: 'tool', kind: 'terminal' },
        },
        terminalPanelView: { ...view, focused },
      };
    });
  };
};
