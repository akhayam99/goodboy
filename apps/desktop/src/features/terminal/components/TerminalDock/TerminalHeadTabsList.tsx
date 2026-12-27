import { useContext, useId, useRef, type KeyboardEvent } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { closeDockTerminal } from '../../closeDockTerminal';
import { useTerminalDockTabs } from '../../hooks/useTerminalDockTabs';
import { showTerminalTab } from '../../showTerminalTab';
import { TerminalCloseArmContext } from './terminalCloseArmContext';
import { useTerminalCloseArm } from './useTerminalCloseArm';
import { TerminalHeadTab } from './TerminalHeadTab';
import { TerminalHeadWidthContext } from './terminalHeadWidthContext';
import { terminalTabWidthOf } from '../../terminalTabWidthOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isShown: boolean;
  readonly handleKey: string | undefined;
  readonly onShow: () => void;
};

type ShowParams = {
  readonly tab: TerminalTab;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLDivElement>;
};

const NO_PORTS: ReadonlyArray<number> = [];

export const TerminalHeadTabsList = ({ workspaceId, isShown, handleKey, onShow }: Props) => {
  const dock = useTerminalDockTabs({ workspaceId });
  const { terminals, selectedId } = dock;
  const listRef = useRef<HTMLDivElement | null>(null);
  const stripId = useId();
  const own = useTerminalCloseArm();
  const closeArm = useContext(TerminalCloseArmContext) ?? own;
  const head = useContext(TerminalHeadWidthContext);
  const tabs = terminals.map((terminal) => terminal.tab);
  const width = head === null ? null : terminalTabWidthOf({ head, count: tabs.length });
  const domIdOf = ({ tab }: ShowParams): string => `${stripId}-${tab.id}`;

  const show = ({ tab }: ShowParams): void => {
    showTerminalTab({ tab });
    onShow();
  };

  const handleKeyDown = ({ event }: KeyParams): void => {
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
    show({ tab: next });
    window.requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLElement>(`[data-terminal-tab="${next.id}"] [role="tab"]`)
        ?.focus();
    });
  };

  return (
    <div ref={listRef} onKeyDown={(event) => handleKeyDown({ event })} className="contents">
      {tabs.length > 0 ? (
        <div
          role="tablist"
          aria-label="Terminals"
          aria-owns={tabs.map((tab) => domIdOf({ tab })).join(' ')}
          className="sr-only"
        />
      ) : null}
      {terminals.map((terminal) => (
        <TerminalHeadTab
          key={terminal.tab.id}
          terminal={terminal}
          terminals={terminals}
          panelKey={dock.panelKey}
          known={dock.knownIds}
          domId={domIdOf({ tab: terminal.tab })}
          width={width}
          handleKey={handleKey}
          isSelected={isShown && terminal.tab.id === selectedId}
          isBusy={dock.busyIds.has(terminal.tab.id)}
          isArmed={closeArm.armedId === terminal.tab.id}
          exit={dock.exits.get(terminal.tab.id)}
          command={dock.commandOf(terminal.tab)}
          ports={dock.ports.get(terminal.tab.id) ?? NO_PORTS}
          pageSessionId={dock.pageSessionId}
          onSelect={() => show({ tab: terminal.tab })}
          onArm={() => closeArm.arm({ id: terminal.tab.id })}
          onDisarm={closeArm.disarm}
          onClose={() => closeDockTerminal({ tab: terminal.tab, terminals, selectedId })}
          onRestart={() => dock.restartTab(terminal.tab)}
          onRename={(title) => dock.renameTab({ tab: terminal.tab, title })}
        />
      ))}
    </div>
  );
};
