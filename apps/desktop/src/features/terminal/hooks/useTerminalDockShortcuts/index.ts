import { isOverlayOpen } from '../../../../shared/keyboard/isOverlayOpen';
import { isTerminalFocused } from '../../../../shared/keyboard/isTerminalFocused';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { closeDockTerminal } from '../../closeDockTerminal';
import type { DockTerminal } from '../../dockTerminalsOf';
import { hideTerminalDock } from '../../hideTerminalDock';
import { useTerminalTabShortcuts } from '../../components/TerminalStudio/useTerminalTabShortcuts';

type Params = {
  readonly terminals: ReadonlyArray<DockTerminal>;
  readonly selectedId: string | null;
  readonly busyIds: ReadonlySet<string>;
  readonly onSelect: (tab: TerminalTab) => void;
  readonly onArm: (params: ArmParams) => void;
  readonly isEnabled: boolean;
};

type ArmParams = {
  readonly id: string;
};

const isOnTab = (): boolean => document.activeElement?.closest('[data-terminal-tab]') != null;

export const useTerminalDockShortcuts = ({
  terminals,
  selectedId,
  busyIds,
  onSelect,
  onArm,
  isEnabled,
}: Params): void => {
  const tabs = terminals.map((terminal) => terminal.tab);

  useShortcut(
    'terminal.closeTab',
    () => {
      if (isOverlayOpen({})) {
        return false;
      }
      const tab = tabs.find((candidate) => candidate.id === selectedId);
      if (tab === undefined) {
        return false;
      }
      if (tab.status !== 'exited' && busyIds.has(tab.id)) {
        onArm({ id: tab.id });
        return;
      }
      if (terminals.length === 1 && tab.status !== 'exited') {
        hideTerminalDock();
        return;
      }
      closeDockTerminal({ tab, terminals, selectedId });
    },
    isEnabled,
    { canDecline: true },
  );

  useTerminalTabShortcuts({
    tabs,
    selectedId,
    onSelect,
    isEnabled,
    isInside: () => isTerminalFocused() || isOnTab(),
  });
};
