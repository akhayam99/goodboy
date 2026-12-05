import { ListGridGroup } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { terminalActivityOf, type TerminalExit } from '../../terminalActivityOf';
import {
  ARCHIVED_GROUP_KEY,
  type TerminalGroup,
  type TerminalWorktree,
} from '../../terminalWorktrees';
import { worktreePorts } from '../../worktreePorts';
import { CloseGroupButton } from './CloseGroupButton';
import { TerminalWorktreeRow } from './TerminalWorktreeRow';

type Props = {
  readonly group: TerminalGroup;
  readonly selectedKey: string | null;
  readonly busyIds: ReadonlySet<string>;
  readonly exits?: ReadonlyMap<string, TerminalExit>;
  readonly commandOf?: (tab: TerminalTab) => string | null;
  readonly portsByTerminal: ReadonlyMap<string, ReadonlyArray<number>>;
  readonly onSelect: (worktree: TerminalWorktree) => void;
  readonly onCloseAll: (group: TerminalGroup) => void;
};

const NO_EXITS: ReadonlyMap<string, TerminalExit> = new Map();

type ActivityParams = {
  readonly worktree: TerminalWorktree;
  readonly busyIds: ReadonlySet<string>;
  readonly exits: ReadonlyMap<string, TerminalExit>;
  readonly commandOf: ((tab: TerminalTab) => string | null) | undefined;
};

const activityOf = ({ worktree, busyIds, exits, commandOf }: ActivityParams) =>
  terminalActivityOf({
    tabIds: worktree.tabs.map((tab) => tab.id),
    busyIds,
    exits,
    commands: new Map(
      worktree.tabs.flatMap((tab) => {
        const command = busyIds.has(tab.id) ? (commandOf?.(tab) ?? null) : null;
        return command === null ? [] : [[tab.id, command] as const];
      }),
    ),
  });

type LeadParams = {
  readonly worktree: TerminalWorktree;
  readonly busyIds: ReadonlySet<string>;
};

const leadTabOf = ({ worktree, busyIds }: LeadParams): TerminalTab | undefined =>
  worktree.tabs.find((tab) => busyIds.has(tab.id)) ?? worktree.tabs[0];

export const TerminalGroupSection = ({
  group,
  selectedKey,
  busyIds,
  exits = NO_EXITS,
  commandOf,
  portsByTerminal,
  onSelect,
  onCloseAll,
}: Props) => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId ?? '');
  const isOpen = useAppStore((state) => state.terminalArchivedOpen[workspaceId] === true);
  const setArchivedOpen = useAppStore((state) => state.setTerminalArchivedOpen);
  const rowCount = group.worktrees.length;
  const isArchived = group.key === ARCHIVED_GROUP_KEY;
  const hasSelected = group.worktrees.some((worktree) => worktree.key === selectedKey);
  const isShown = !isArchived || isOpen || hasSelected;
  return (
    <ListGridGroup
      label={group.title}
      headingLevel={2}
      {...(rowCount > 1 && !isArchived && { count: rowCount })}
      {...(isArchived && {
        fold: {
          label: isShown ? 'Hide' : `Show ${rowCount}`,
          onToggle: () => setArchivedOpen({ workspaceId, isOpen: !isShown }),
        },
        action: <CloseGroupButton group={group} onCloseAll={onCloseAll} />,
      })}
    >
      {isShown
        ? group.worktrees.map((worktree) => {
            const lead = leadTabOf({ worktree, busyIds });
            const isLeadBusy = lead !== undefined && busyIds.has(lead.id);
            return (
              <TerminalWorktreeRow
                key={worktree.key}
                worktree={worktree}
                isSelected={worktree.key === selectedKey}
                isBusy={isLeadBusy}
                activity={activityOf({ worktree, busyIds, exits, commandOf })}
                lead={lead}
                place={group.title}
                exit={lead === undefined ? undefined : exits.get(lead.id)}
                command={isLeadBusy ? (commandOf?.(lead) ?? null) : null}
                ports={worktreePorts({ tabs: worktree.tabs, portsByTerminal })}
                sessionId={worktree.sessionId}
                onSelect={() => onSelect(worktree)}
              />
            );
          })
        : null}
    </ListGridGroup>
  );
};
