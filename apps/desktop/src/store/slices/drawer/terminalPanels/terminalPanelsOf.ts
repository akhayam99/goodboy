import type { TerminalTabId } from '../../../../shared/types/terminal';
import {
  TERMINAL_PANEL_KEYS,
  type DrawerGrid,
  type TerminalPanelKey,
  type TerminalPanelSide,
} from '../state';

type Params = {
  readonly grid: DrawerGrid;
};

export type TerminalPanel = {
  readonly key: TerminalPanelKey;
  readonly shells: ReadonlyArray<TerminalTabId>;
  readonly side: TerminalPanelSide | null;
};

export const terminalPanelsOf = ({ grid }: Params): ReadonlyArray<TerminalPanel> => {
  const isFirstOpen = grid.columns.some((column) =>
    column.some((panel) => panel.kind === 'terminal'),
  );
  if (!isFirstOpen) {
    return [];
  }
  const stored = grid.terminals ?? {};
  return TERMINAL_PANEL_KEYS.flatMap((key) => {
    const panel = stored[key];
    if (panel !== undefined) {
      return [{ key, shells: panel.shells, side: key === 'terminal' ? null : panel.side }];
    }
    return key === 'terminal' ? [{ key, shells: [], side: null }] : [];
  });
};
