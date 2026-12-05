import { RotateCcw } from '@goodboy/ui/icons';
import { Chip, IconButton, StateDot, Tooltip } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { toolTabClassName } from '../../../../shared/utils/toolTabClassName';
import { useHoverCardAnchor } from '../../../../shared/hooks/useHoverCardAnchor';
import type { TerminalExit } from '../../terminalActivityOf';
import { terminalTabStateOf, terminalTabStateWords } from '../../terminalTabStateOf';
import type { TerminalWorktree } from '../../terminalWorktrees';
import { TerminalTabCard } from '../TerminalDock/TerminalTabCard';
import { CloseTerminal } from './CloseTerminal';
import { TerminalRowName } from './TerminalRowName';

type Props = {
  readonly tab: TerminalTab;
  readonly worktree: TerminalWorktree;
  readonly exit: TerminalExit | undefined;
  readonly ports: ReadonlyArray<number>;
  readonly sessionId: SessionId | null;
  readonly domId: string;
  readonly isSelected: boolean;
  readonly isBusy: boolean;
  readonly command: string | null;
  readonly isArmed: boolean;
  readonly onSelect: () => void;
  readonly onArm: () => void;
  readonly onDisarm: () => void;
  readonly onClose: () => void;
  readonly onRestart: () => void;
  readonly onRename: (title: string) => Promise<void>;
};

export const TerminalTabItem = ({
  tab,
  worktree,
  exit,
  ports,
  sessionId,
  domId,
  isSelected,
  isBusy,
  command,
  isArmed,
  onSelect,
  onArm,
  onDisarm,
  onClose,
  onRestart,
  onRename,
}: Props) => {
  const hover = useHoverCardAnchor();
  const isExited = tab.status === 'exited';
  const isBusyNow = !isExited && isBusy;
  const state = terminalTabStateOf({ tab, isBusy, exit });
  return (
    <>
      <div
        {...hover.anchorProps}
        data-terminal-tab={tab.id}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('button, input') !== null) {
            return;
          }
          onSelect();
        }}
        className={toolTabClassName({ isSelected })}
      >
        <StateDot
          state={state}
          label={terminalTabStateWords({ state, exit, tab })}
          isLive
          className="shrink-0"
        />
        <TerminalRowName
          id={domId}
          name={tab.title}
          isSelected={isSelected}
          isTab
          onSelect={onSelect}
          onRename={onRename}
        />
        {isBusyNow && command !== null && command !== tab.title ? (
          <Tooltip content={command}>
            <span className="min-w-0 shrink truncate text-code text-faint-foreground">
              {command}
            </span>
          </Tooltip>
        ) : null}
        {isExited ? (
          <Chip
            tone="danger"
            kind="state"
            label={tab.openError === undefined ? 'exited' : 'failed'}
          />
        ) : null}
        {isExited ? (
          <IconButton
            icon={RotateCcw}
            label={`Restart ${tab.title}`}
            size="xs"
            onClick={onRestart}
          />
        ) : null}
        <CloseTerminal
          name={tab.title}
          isBusy={isBusyNow}
          isArmed={isArmed}
          command={command}
          onClose={onClose}
          onArm={onArm}
          onDisarm={onDisarm}
        />
      </div>
      {hover.target === null ? null : (
        <TerminalTabCard
          anchor={hover.target}
          terminal={{ tab, worktree, place: null }}
          state={state}
          exit={exit}
          command={command}
          ports={ports}
          pageSessionId={sessionId}
          onKeep={hover.keep}
          onLeave={hover.leave}
          onClose={hover.close}
        />
      )}
    </>
  );
};
