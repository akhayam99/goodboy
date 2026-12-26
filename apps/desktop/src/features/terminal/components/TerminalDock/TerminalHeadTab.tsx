import { useEffect } from 'react';
import { RotateCcw } from '@goodboy/ui/icons';
import { IconButton, StateDot, cn, segmentTabClassName } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { TerminalPanelKey } from '../../../../store/slices/drawer/state';
import { terminalShellDrag } from '../../shellDrag/terminalShellDrag';
import { useIsShellLifted } from '../../hooks/useIsShellLifted';
import type { DockTerminal } from '../../dockTerminalsOf';
import { useAppStore } from '../../../../store';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import type { ObjectTarget } from '../../../actions/types';
import { requestTerminalRename } from '../../requestTerminalRename';
import { useTerminalSplit } from '../../hooks/useTerminalSplit';
import { useTerminalTabFacts } from '../../hooks/useTerminalTabFacts';
import { useHoverCardAnchor } from '../../../../shared/hooks/useHoverCardAnchor';
import type { TerminalExit } from '../../TerminalExit';
import { terminalTabStateOf, terminalTabStateWords } from '../../terminalTabStateOf';
import { CloseTerminal } from '../TerminalStudio/CloseTerminal';
import { TerminalRowName } from '../TerminalStudio/TerminalRowName';
import { TerminalTabCard } from './TerminalTabCard';

const RESTART_ROOM_PX = 96;

type Props = {
  readonly terminal: DockTerminal;
  readonly terminals: ReadonlyArray<DockTerminal>;
  readonly panelKey: TerminalPanelKey;
  readonly known: ReadonlyArray<TerminalTabId>;
  readonly domId: string;
  readonly width: number | null;
  readonly handleKey: string | undefined;
  readonly isSelected: boolean;
  readonly isBusy: boolean;
  readonly isArmed: boolean;
  readonly exit: TerminalExit | undefined;
  readonly command: string | null;
  readonly ports: ReadonlyArray<number>;
  readonly pageSessionId: SessionId | null;
  readonly onSelect: () => void;
  readonly onArm: () => void;
  readonly onDisarm: () => void;
  readonly onClose: () => void;
  readonly onRestart: () => void;
  readonly onRename: (title: string) => Promise<void>;
};

export const TerminalHeadTab = ({
  terminal,
  terminals,
  panelKey,
  known,
  domId,
  width,
  handleKey,
  isSelected,
  isBusy,
  isArmed,
  exit,
  command,
  ports,
  pageSessionId,
  onSelect,
  onArm,
  onDisarm,
  onClose,
  onRestart,
  onRename,
}: Props) => {
  const { tab } = terminal;
  const hover = useHoverCardAnchor();
  const run = useAppStore((store) => store.terminalRuns[tab.id]);
  const state = terminalTabStateOf({ tab, isBusy, exit, run });
  const isBusyNow = state === 'running';
  const isLifted = useIsShellLifted({ id: tab.id });
  const split = useTerminalSplit({ tab, terminals });
  const facts = useTerminalTabFacts({
    worktree: terminal.worktree,
    tab,
    handoffSessionId: pageSessionId,
    canOpenSession: pageSessionId === null,
    split,
    verbs: {
      onRestart: state === 'stopped' ? onRestart : null,
      onRename: () => requestTerminalRename({ tabId: tab.id }),
      onClose: isBusyNow ? onArm : onClose,
    },
  });
  const menuTarget: ObjectTarget | null = facts === null ? null : { kind: 'terminalTab', facts };
  useEffect(() => {
    if (!isSelected) {
      return;
    }
    document
      .getElementById(domId)
      ?.closest('[data-terminal-tab]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [isSelected, domId]);

  return (
    <>
      <ObjectMenuTrigger target={menuTarget} anchorKey={`terminal-tab:${tab.id}`}>
        {(menu) => (
          <div
            {...hover.anchorProps}
            data-dock-tab={handleKey}
            data-terminal-tab={tab.id}
            data-terminal-name={tab.title}
            data-lifted={isLifted ? '' : undefined}
            data-selected={isSelected ? '' : undefined}
            onPointerDown={(event) => {
              if (
                event.target instanceof Element &&
                event.target.closest('button, input') !== null
              ) {
                return;
              }
              terminalShellDrag.press({ event, tab, panelKey, known });
            }}
            data-row={tab.id}
            onContextMenu={menu.onContextMenu}
            onKeyDown={(event) => {
              menu.onKeyDown(event);
              if (event.defaultPrevented) {
                return;
              }
              if (terminalShellDrag.key({ event })) {
                return;
              }
              if (event.key !== 'Enter' || !event.shiftKey || event.repeat) {
                return;
              }
              event.preventDefault();
              event.stopPropagation();
              terminalShellDrag.lift({ tab, panelKey, known });
            }}
            onClick={(event) => {
              if (
                event.target instanceof Element &&
                event.target.closest('button, input') !== null
              ) {
                return;
              }
              onSelect();
            }}
            style={width === null ? undefined : { width }}
            className={cn(
              'max-w-40 shrink-0 cursor-pointer select-none gap-1 data-[lifted]:opacity-50 pr-0.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring',
              segmentTabClassName({ isActive: isSelected, step: 'xs' }),
              width !== null && 'justify-start',
            )}
          >
            <StateDot
              state={state}
              label={terminalTabStateWords({ state, exit, tab })}
              isLive
              className="shrink-0"
            />
            <TerminalRowName
              id={domId}
              tabId={tab.id}
              name={tab.title}
              isSelected={isSelected}
              isTab
              onSelect={onSelect}
              onRename={onRename}
            />
            {state === 'stopped' && (isSelected || width === null || width >= RESTART_ROOM_PX) ? (
              <IconButton
                icon={RotateCcw}
                label={`Restart ${tab.title}`}
                size="xs"
                onClick={onRestart}
              />
            ) : null}
            <span className="flex shrink-0">
              <CloseTerminal
                name={tab.title}
                isBusy={isBusyNow}
                isArmed={isArmed}
                command={command}
                size="xs"
                onClose={onClose}
                onArm={onArm}
                onDisarm={onDisarm}
              />
            </span>
          </div>
        )}
      </ObjectMenuTrigger>
      {hover.target === null ? null : (
        <TerminalTabCard
          anchor={hover.target}
          terminal={terminal}
          state={state}
          exit={exit}
          command={command}
          ports={ports}
          pageSessionId={pageSessionId}
          onKeep={hover.keep}
          onLeave={hover.leave}
          onClose={hover.close}
        />
      )}
    </>
  );
};
