import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { SessionId } from '@goodboy/types';
import { ToolTabStrip } from '../../../../shared/components/ToolTabStrip';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { isOverlayOpen } from '../../../../shared/keyboard/isOverlayOpen';
import { isTerminalFocused } from '../../../../shared/keyboard/isTerminalFocused';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import type { TerminalExit } from '../../terminalActivityOf';
import type { TerminalWorktree } from '../../terminalWorktrees';
import { TerminalTabItem } from './TerminalTabItem';
import { useTerminalTabShortcuts } from './useTerminalTabShortcuts';

type RenameParams = {
  readonly tab: TerminalTab;
  readonly title: string;
};

type Props = {
  readonly label: string;
  readonly worktree: TerminalWorktree;
  readonly tabs: ReadonlyArray<TerminalTab>;
  readonly selectedId: string | null;
  readonly busyIds: ReadonlySet<string>;
  readonly exits: ReadonlyMap<string, TerminalExit>;
  readonly portsByTerminal: ReadonlyMap<string, ReadonlyArray<number>>;
  readonly commandOf: (tab: TerminalTab) => string | null;
  readonly onSelect: (tab: TerminalTab) => void;
  readonly onClose: (tab: TerminalTab) => void;
  readonly onRestart: (tab: TerminalTab) => void;
  readonly onRename: (params: RenameParams) => Promise<void>;
  readonly onNew: () => void;
  readonly onCloseLastIdle?: () => void;
  readonly isShortcutEnabled?: boolean;
  readonly isUnderHead?: boolean;
  readonly scope?: ReactNode;
  readonly folderAction?: ReactNode;
  readonly actions?: ReactNode;
  readonly sessionId?: SessionId | null;
};

const NO_PORTS: ReadonlyArray<number> = [];

export const TerminalTabStrip = ({
  label,
  worktree,
  tabs,
  selectedId,
  busyIds,
  exits,
  portsByTerminal,
  commandOf,
  onSelect,
  onClose,
  onRestart,
  onRename,
  onNew,
  onCloseLastIdle,
  isShortcutEnabled = true,
  isUnderHead = false,
  scope = null,
  folderAction = null,
  actions = null,
  sessionId = null,
}: Props) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const stripId = useId();
  const [armedId, setArmedId] = useState<string | null>(null);
  const domIdOf = (tab: TerminalTab): string => `${stripId}-${tab.id}`;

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
        setArmedId(tab.id);
        return;
      }
      if (onCloseLastIdle !== undefined && tabs.length === 1 && tab.status !== 'exited') {
        onCloseLastIdle();
        return;
      }
      onClose(tab);
    },
    isShortcutEnabled,
    { canDecline: true },
  );

  useTerminalTabShortcuts({
    tabs,
    selectedId,
    onSelect,
    isEnabled: isShortcutEnabled,
    isInside: () =>
      isTerminalFocused() || listRef.current?.contains(document.activeElement) === true,
  });

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    if (!(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'tab') {
      return;
    }
    const index = tabs.findIndex((tab) => tab.id === selectedId);
    if (index < 0 || tabs.length < 2) {
      return;
    }
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : tabs.length - 1;
    const next = tabs[(index + step) % tabs.length];
    if (next === undefined) {
      return;
    }
    onSelect(next);
    window.requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLElement>(`[data-terminal-tab="${next.id}"] [role="tab"]`)
        ?.focus();
    });
  };

  return (
    <ToolTabStrip
      newLabel={`New tab on ${label}`}
      newShortcut="terminal.newTab"
      onNew={onNew}
      isUnderHead={isUnderHead}
      scope={scope}
      trailing={
        <>
          {folderAction}
          {actions}
        </>
      }
    >
      <div ref={listRef} onKeyDown={handleKeyDown} className="flex items-center gap-1">
        <div
          role="tablist"
          aria-label={`Terminals on ${label}`}
          aria-owns={tabs.map(domIdOf).join(' ')}
          className="sr-only"
        />
        {tabs.map((tab) => (
          <TerminalTabItem
            key={tab.id}
            tab={tab}
            worktree={worktree}
            exit={exits.get(tab.id)}
            ports={portsByTerminal.get(tab.id) ?? NO_PORTS}
            sessionId={sessionId}
            domId={domIdOf(tab)}
            isSelected={tab.id === selectedId}
            isBusy={busyIds.has(tab.id)}
            command={commandOf(tab)}
            isArmed={armedId === tab.id}
            onSelect={() => onSelect(tab)}
            onArm={() => setArmedId(tab.id)}
            onDisarm={() => setArmedId(null)}
            onClose={() => onClose(tab)}
            onRestart={() => onRestart(tab)}
            onRename={(title) => onRename({ tab, title })}
          />
        ))}
      </div>
    </ToolTabStrip>
  );
};
