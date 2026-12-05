import { Folder, GitBranch } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, ListGridRow, StateDot, TEXT_ROLE } from '@goodboy/ui';

import { useHoverCardAnchor } from '../../../../shared/hooks/useHoverCardAnchor';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../../shared/types/terminal';
import type { TerminalActivity, TerminalExit } from '../../terminalActivityOf';
import { terminalTabStateOf, terminalTabStateWords } from '../../terminalTabStateOf';
import { TerminalTabCard } from '../TerminalDock/TerminalTabCard';
import type { TerminalWorktree } from '../../terminalWorktrees';

type Props = {
  readonly worktree: TerminalWorktree;
  readonly isSelected: boolean;
  readonly isBusy: boolean;
  readonly activity?: TerminalActivity | null;
  readonly lead: TerminalTab | undefined;
  readonly place: string;
  readonly exit: TerminalExit | undefined;
  readonly command: string | null;
  readonly ports: ReadonlyArray<number>;
  readonly sessionId: SessionId | null;
  readonly onSelect: () => void;
};

const ACTIVITY_TONE: Readonly<Record<TerminalActivity['tone'], string>> = {
  running: 'text-info',
  passed: TEXT_ROLE.hint,
  failed: 'text-danger',
};

type TooltipParams = {
  readonly worktree: TerminalWorktree;
  readonly activity: TerminalActivity | null;
};

const tooltipOf = ({ worktree, activity }: TooltipParams): string => {
  const folder = worktree.path ?? worktree.folder ?? worktree.projectName;
  return [folder, ...(activity === null ? [] : [activity.text])].join(' · ');
};

export const TerminalWorktreeRow = ({
  worktree,
  isSelected,
  isBusy,
  activity = null,
  lead,
  place,
  exit,
  command,
  ports,
  sessionId,
  onSelect,
}: Props) => {
  const hover = useHoverCardAnchor();
  const state = lead === undefined ? 'idle' : terminalTabStateOf({ tab: lead, isBusy, exit });
  const words = lead === undefined ? 'Idle' : terminalTabStateWords({ state, exit, tab: lead });
  const Icon = worktree.branch === null ? Folder : GitBranch;
  const name =
    worktree.branch === null
      ? worktree.projectName
      : `${worktree.projectName} · ${worktree.branch}`;
  return (
    <ListGridRow
      rowHeight={28}
      isSelected={isSelected}
      ariaLabel={name}
      tooltip={tooltipOf({ worktree, activity })}
      onSelect={onSelect}
      cells={[
        <Icon size={ICON_SIZE.row} aria-hidden className={TEXT_ROLE.hint} />,
        <>
          <span className="min-w-0 max-w-[50%] shrink-0 truncate">{worktree.projectName}</span>
          {worktree.branch === null ? null : (
            <span className={cn('min-w-0 flex-1 truncate font-mono text-ui', TEXT_ROLE.hint)}>
              {worktree.branch}
            </span>
          )}
          {activity === null ? null : (
            <span
              data-terminal-activity={activity.tone}
              className={cn(
                'min-w-0 max-w-[45%] shrink truncate font-mono text-ui',
                ACTIVITY_TONE[activity.tone],
              )}
            >
              {activity.text}
            </span>
          )}
        </>,
        '',
        <>
          <span {...hover.anchorProps} className="inline-flex">
            <StateDot state={state} label={words} isLive />
          </span>
          {hover.target === null || lead === undefined ? null : (
            <TerminalTabCard
              anchor={hover.target}
              terminal={{ tab: lead, worktree, place }}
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
        </>,
      ]}
    />
  );
};
