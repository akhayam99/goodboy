import type { TerminalTabId } from '../../../../shared/types/terminal';
import {
  TERMINAL_PANEL_KEYS,
  type DrawerGrid,
  type TerminalPanelAt,
  type TerminalPanelKey,
  type TerminalPanelSide,
} from '../state';

type Params = {
  readonly grid: DrawerGrid;
  readonly known?: ReadonlyArray<TerminalTabId>;
};

type LiveParams = {
  readonly shells: ReadonlyArray<TerminalTabId>;
};

export type TerminalPanel = {
  readonly key: TerminalPanelKey;
  readonly shells: ReadonlyArray<TerminalTabId>;
  readonly side: TerminalPanelSide | null;
  readonly at?: TerminalPanelAt;
};

export const terminalPanelsOf = ({ grid, known = [] }: Params): ReadonlyArray<TerminalPanel> => {
  const isFirstOpen = grid.columns.some((column) =>
    column.some((panel) => panel.kind === 'terminal'),
  );
  if (!isFirstOpen) {
    return [];
  }
  const stored = grid.terminals ?? {};
  const isKnownOnly = known.length > 0;
  const live = ({ shells }: LiveParams): ReadonlyArray<TerminalTabId> =>
    isKnownOnly ? shells.filter((id) => known.includes(id)) : shells;
  const listed = new Set(TERMINAL_PANEL_KEYS.flatMap((key) => stored[key]?.shells ?? []));
  const unlisted = known.filter((id) => !listed.has(id));
  return TERMINAL_PANEL_KEYS.flatMap((key): ReadonlyArray<TerminalPanel> => {
    const panel = stored[key];
    if (key === 'terminal') {
      return [{ key, shells: [...live({ shells: panel?.shells ?? [] }), ...unlisted], side: null }];
    }
    if (panel === undefined) {
      return [];
    }
    const shells = live({ shells: panel.shells });
    if (isKnownOnly && shells.length === 0) {
      return [];
    }
    return [{ key, shells, side: panel.side, ...(panel.at === undefined ? {} : { at: panel.at }) }];
  });
};
