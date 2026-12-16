import { LayoutGrid } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { dockTerminalIdOf } from '../../terminal/dockTerminalIdOf';
import { dockTerminalsInState } from '../../terminal/dockTerminalsInState';
import { canSplitTerminalPanel } from '../../terminal/canSplitTerminalPanel';
import { terminalPanelStripOf } from '../../terminal/terminalPanelStripOf';
import { moveTerminalShell } from '../../terminal/shellDrag/moveTerminalShell';
import {
  EMPTY_TERMINAL_PANEL_VIEW,
  type DrawerGrid,
  type TerminalPanelSide,
} from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import type { SessionId } from '@goodboy/types';
import type { PaletteEntry } from '../types';

type Params = {
  readonly grid: DrawerGrid;
  readonly sessionId: SessionId | null;
};

const SIDES: ReadonlyArray<TerminalPanelSide> = ['right', 'down'];

export const terminalPanelEntries = ({ grid, sessionId }: Params): ReadonlyArray<PaletteEntry> => {
  const state = useAppStore.getState();
  const { currentWorkspaceId: workspaceId } = state;
  if (workspaceId === null) {
    return [];
  }
  const terminals = dockTerminalsInState({ state, workspaceId });
  const known = terminals.map((item) => item.tab.id);
  const panels = terminalPanelsOf({ grid, known });
  const view = state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW;
  const selectedId = dockTerminalIdOf({ state });
  return panels.flatMap((panel): ReadonlyArray<PaletteEntry> => {
    const strip = terminalPanelStripOf({
      grid,
      view,
      panelKey: panel.key,
      terminals,
      selectedId,
    });
    const shown = strip.terminals.find((item) => item.tab.id === strip.selectedId)?.tab;
    if (shown === undefined) {
      return [];
    }
    const splits = canSplitTerminalPanel({
      panelCount: panels.length,
      shellCount: strip.terminals.length,
    })
      ? SIDES.map((side): PaletteEntry => ({
          key: `terminal-split:${panel.key}:${side}`,
          label: `Split ${shown.title} ${side}`,
          kind: 'action',
          group: 'action',
          icon: LayoutGrid,
          run: () =>
            void moveTerminalShell({
              tab: shown,
              from: panel.key,
              move: { kind: 'split', side },
              known,
            }),
        }))
      : [];
    const closes: ReadonlyArray<PaletteEntry> =
      panel.key === 'terminal'
        ? []
        : [
            {
              key: `terminal-close:${panel.key}`,
              label: `Close Terminal panel, ${shown.title}`,
              kind: 'action',
              group: 'action',
              icon: LayoutGrid,
              run: () =>
                void useAppStore
                  .getState()
                  .closeTerminalPanel({ workspaceId, sessionId, panelKey: panel.key }),
            },
          ];
    return [...splits, ...closes];
  });
};
