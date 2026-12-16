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
import type { TerminalShellDropTarget } from './terminalShellDropTarget';

type Params = {
  readonly tab: TerminalTab;
  readonly from: TerminalPanelKey;
  readonly target: TerminalShellDropTarget;
  readonly known: ReadonlyArray<TerminalTabId>;
};

type DropSentenceParams = {
  readonly title: string;
  readonly from: TerminalPanelKey;
  readonly target: TerminalShellDropTarget;
};

const dropSentenceOf = ({ title, from, target }: DropSentenceParams): string => {
  if (target.kind === 'edge') {
    return `${title} moved to a new Terminal panel ${target.side === 'right' ? 'on the right' : 'below'}. Command Z to undo.`;
  }
  return target.panelKey === from
    ? `${title} moved to position ${target.index + 1}.`
    : `${title} moved to another Terminal panel. Command Z to undo.`;
};

export const commitTerminalShellDrop = async ({
  tab,
  from,
  target,
  known,
}: Params): Promise<boolean> => {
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
  const destination = target.kind === 'strip' ? target.panelKey : free;
  const isCommitted =
    target.kind === 'strip'
      ? await state.joinTerminalShell({
          workspaceId,
          sessionId,
          shellId: tab.id,
          panelKey: target.panelKey,
          index: target.index,
          known,
        })
      : await state.splitTerminalShell({
          workspaceId,
          sessionId,
          shellId: tab.id,
          side: target.side,
          known,
        });
  if (!isCommitted || destination === undefined) {
    return false;
  }
  if (destination === 'terminal') {
    showTerminalTab({ tab });
    announce({ message: dropSentenceOf({ title: tab.title, from, target }) });
    return true;
  }
  useAppStore.getState().selectTerminalPanelShell({ panelKey: destination, shellId: tab.id });
  useAppStore.getState().focusTerminalPanel({ panelKey: destination });
  announce({ message: dropSentenceOf({ title: tab.title, from, target }) });
  return true;
};
