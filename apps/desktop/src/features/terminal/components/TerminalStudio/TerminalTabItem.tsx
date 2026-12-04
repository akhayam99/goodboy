import { RotateCcw } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { Chip, IconButton, StateDot, Tooltip, cn } from '@goodboy/ui';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { toolTabClassName } from '../../../../shared/utils/toolTabClassName';
import { PortChip } from '../PortChip';
import { CloseTerminal } from './CloseTerminal';
import { TerminalRowName } from './TerminalRowName';

type Props = {
  readonly tab: TerminalTab;
  readonly domId: string;
  readonly isSelected: boolean;
  readonly isBusy: boolean;
  readonly command: string | null;
  readonly ports: ReadonlyArray<number>;
  readonly sessionId: SessionId | null;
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
  domId,
  isSelected,
  isBusy,
  command,
  ports,
  sessionId,
  isArmed,
  onSelect,
  onArm,
  onDisarm,
  onClose,
  onRestart,
  onRename,
}: Props) => {
  const isExited = tab.status === 'exited';
  const isBusyNow = !isExited && isBusy;
  return (
    <div
      data-terminal-tab={tab.id}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button, input') !== null) {
          return;
        }
        onSelect();
      }}
      className={cn(toolTabClassName({ isSelected }), ports.length > 0 && 'max-w-80')}
    >
      {isBusyNow ? <StateDot state="running" label="Running a process" isLive /> : null}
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
          <span className="min-w-0 shrink truncate text-code text-faint-foreground">{command}</span>
        </Tooltip>
      ) : null}
      {ports.length === 0 ? null : (
        <span data-terminal-tab-ports="" className="flex shrink-0 items-center gap-1">
          {ports.map((port) => (
            <PortChip key={port} port={port} sessionId={sessionId} />
          ))}
        </span>
      )}
      {isExited ? (
        <Chip
          tone="danger"
          kind="state"
          label={tab.openError === undefined ? 'exited' : 'failed'}
        />
      ) : null}
      {isExited ? (
        <IconButton icon={RotateCcw} label={`Restart ${tab.title}`} size="xs" onClick={onRestart} />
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
  );
};
