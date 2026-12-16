import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { DrawerGrid, TerminalPanelKey } from '../state';
import { gridWithTerminalPanels } from './gridWithTerminalPanels';
import { terminalPanelKeyOf } from './terminalPanelKeyOf';
import { terminalPanelsOf } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly shellId: TerminalTabId;
  readonly panelKey: TerminalPanelKey;
  readonly index: number;
  readonly known?: ReadonlyArray<TerminalTabId>;
};

export const gridAfterTerminalJoin = ({
  grid,
  shellId,
  panelKey,
  index,
  known,
}: Params): DrawerGrid | null => {
  const scope = known === undefined ? {} : { known };
  const panels = terminalPanelsOf({ grid, ...scope });
  const target = panels.find((panel) => panel.key === panelKey);
  const from = terminalPanelKeyOf({ grid, shellId, ...scope });
  if (target === undefined || from === null) {
    return null;
  }
  const rest = target.shells.filter((id) => id !== shellId);
  const at = Math.min(Math.max(Math.trunc(index), 0), rest.length);
  const landed = [...rest.slice(0, at), shellId, ...rest.slice(at)];
  const isUnchanged =
    from === panelKey &&
    landed.length === target.shells.length &&
    landed.every((id, position) => id === target.shells[position]);
  if (isUnchanged) {
    return null;
  }
  const next = panels
    .map((panel) =>
      panel.key === panelKey
        ? { ...panel, shells: landed }
        : { ...panel, shells: panel.shells.filter((id) => id !== shellId) },
    )
    .filter(
      (panel) => panel.key === 'terminal' || panel.key === panelKey || panel.shells.length > 0,
    );
  return gridWithTerminalPanels({ grid, panels: next });
};
