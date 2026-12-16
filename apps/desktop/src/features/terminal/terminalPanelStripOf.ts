import type { TerminalTabId } from '../../shared/types/terminal';
import type {
  DrawerGrid,
  TerminalPanelKey,
  TerminalPanelView,
} from '../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import type { DockTerminal } from './dockTerminalsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly view: TerminalPanelView;
  readonly panelKey: TerminalPanelKey;
  readonly terminals: ReadonlyArray<DockTerminal>;
  readonly selectedId: TerminalTabId | null;
};

export type TerminalPanelStrip = {
  readonly terminals: ReadonlyArray<DockTerminal>;
  readonly selectedId: TerminalTabId | null;
};

export const terminalPanelStripOf = ({
  grid,
  view,
  panelKey,
  terminals,
  selectedId,
}: Params): TerminalPanelStrip => {
  const panels = terminalPanelsOf({ grid, known: terminals.map((item) => item.tab.id) });
  const panel = panels.find((candidate) => candidate.key === panelKey);
  if (panel === undefined) {
    return { terminals, selectedId };
  }
  const ordered = panel.shells.flatMap((id) => terminals.find((item) => item.tab.id === id) ?? []);
  if (panels.length < 2) {
    return { terminals: ordered, selectedId };
  }
  const chosen = panelKey === 'terminal' ? selectedId : (view.active[panelKey] ?? null);
  const shown =
    chosen !== null && panel.shells.includes(chosen) ? chosen : (panel.shells[0] ?? null);
  return { terminals: ordered, selectedId: shown };
};
