import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import { announce } from '../../../shared/lib/announcer';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import {
  EMPTY_DRAWER_GRID,
  TERMINAL_PANEL_KEYS,
  type TerminalPanelKey,
} from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { showTerminalTab } from '../showTerminalTab';
import type { TerminalShellMove } from './terminalShellMove';

type Params = {
  readonly tab: TerminalTab;
  readonly from: TerminalPanelKey;
  readonly move: TerminalShellMove;
  readonly known: ReadonlyArray<TerminalTabId>;
};

type SentenceParams = {
  readonly title: string;
  readonly from: TerminalPanelKey;
  readonly move: TerminalShellMove;
};

const dropSentenceOf = ({ title, from, move }: SentenceParams): string => {
  if (move.kind === 'split') {
    return `${title} moved to a new Terminal panel ${move.side === 'right' ? 'on the right' : 'below'}. Command Z to undo.`;
  }
  return move.panelKey === from
    ? `${title} moved to position ${move.index + 1}.`
    : `${title} moved to another Terminal panel. Command Z to undo.`;
};

export const moveTerminalShell = async ({ tab, from, move, known }: Params): Promise<boolean> => {
  const state = useAppStore.getState();
  const { currentSessionId: sessionId } = state;
  const workspaceId =
    (sessionId === null ? null : sessionById(state.sessions, sessionId)?.workspaceId) ??
    state.currentWorkspaceId;
  if (workspaceId === null) {
    return false;
  }
  const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
  const free = TERMINAL_PANEL_KEYS.find(
    (key) => !terminalPanelsOf({ grid, known }).some((panel) => panel.key === key),
  );
  const destination = move.kind === 'join' ? move.panelKey : free;
  const isCommitted =
    move.kind === 'join'
      ? await state.joinTerminalShell({
          workspaceId,
          sessionId,
          shellId: tab.id,
          panelKey: move.panelKey,
          index: move.index,
          known,
        })
      : await state.splitTerminalShell({
          workspaceId,
          sessionId,
          shellId: tab.id,
          side: move.side,
          known,
        });
  if (!isCommitted || destination === undefined) {
    return false;
  }
  if (destination === 'terminal') {
    showTerminalTab({ tab });
    announce({ message: dropSentenceOf({ title: tab.title, from, move }) });
    return true;
  }
  useAppStore.getState().selectTerminalPanelShell({ panelKey: destination, shellId: tab.id });
  useAppStore.getState().focusTerminalPanel({ panelKey: destination });
  announce({ message: dropSentenceOf({ title: tab.title, from, move }) });
  return true;
};
