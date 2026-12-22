import { AppWindow, Unplug } from '@goodboy/ui/icons';
import { ConfirmPopover, ICON_SIZE, IconButton, InteractiveRow, StatusDot } from '@goodboy/ui';
import type { Workspace } from '@goodboy/types';
import { useAppStore, useWorkspaceAttentionEntry } from '../../../../store';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';

import { NEW_WINDOW_TOOLTIP } from '../../newWindowTooltip';
import { useWorkspaceRowFacts } from '../../hooks/useWorkspaceRowFacts';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { needYouWords } from '../../needYouWords';
import { workspaceFaceLabel } from '../../workspaceFaceLabel';
import { workspaceFolderPath } from '../../workspaceFolderPath';
import { WorkspaceAttentionMark } from '../WorkspaceAttentionMark';
import { WorkspaceTile } from '../WorkspaceSwitcher/WorkspaceTile';

type Props = {
  readonly workspace: Workspace;
  readonly home: string | null;
  readonly onOpen: () => void;
  readonly onOpenNewWindow: () => void;
  readonly onDisconnect: () => void;
};

export const WorkspaceRow = ({ workspace, home, onOpen, onOpenNewWindow, onDisconnect }: Props) => {
  const { lastSeen, hasUnread } = useWorkspaceRowFacts({ workspace });
  const attention = useWorkspaceAttentionEntry({ workspaceId: workspace.id });
  const folders = useAppStore((state) =>
    workspaceFaceLabel({
      projects: state.projects,
      workspaceId: workspace.id,
      folderPurpose: state.folderPurpose,
    }),
  );
  const path = useAppStore((state) =>
    workspaceFolderPath({ projects: state.projects, workspaceId: workspace.id, home }),
  );

  return (
    <li data-workspace-row={workspace.name}>
      <ObjectMenuTrigger
        target={{ kind: 'workspace', facts: { name: workspace.name, onOpen, onOpenNewWindow } }}
        anchorKey={`workspace-launcher:${workspace.id}`}
      >
        {(menu) => (
          <InteractiveRow
            menu={menu}
            label={
              attention === null
                ? `Open ${workspace.name}`
                : `Open ${workspace.name}, ${needYouWords({ count: attention.count })}`
            }
            isSelected={false}
            onOpen={onOpen}
            frameClassName="rounded-none"
            className="flex min-h-14 items-center gap-tight py-2 pl-4 pr-3"
          >
            <WorkspaceTile workspace={workspace} className="size-6" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-ui text-foreground">{workspace.name}</span>
                {attention === null ? null : (
                  <WorkspaceAttentionMark count={attention.count} tone={attention.tone} />
                )}
                {hasUnread ? <StatusDot tone="warning" size="sm" title="Unread activity" /> : null}
              </span>
              <span className="truncate text-meta text-faint-foreground">
                {joinFacts({ facts: [attention?.reasonWords.join(', ') ?? '', folders, path] })}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-0.5">
              <IconButton
                icon={AppWindow}
                label={`Open ${workspace.name} in a new window`}
                tooltip={NEW_WINDOW_TOOLTIP}
                variant="ghost"
                size="xs"
                iconSize={ICON_SIZE.row}
                onClick={onOpenNewWindow}
                className="text-faint-foreground"
              />
              <ConfirmPopover
                role="danger"
                icon={<Unplug size={ICON_SIZE.row} aria-hidden />}
                title={`Disconnect ${workspace.name}?`}
                description="Hides this workspace. Its folders and sessions stay; open its folder to reconnect."
                confirmLabel="Disconnect workspace"
                onConfirm={onDisconnect}
                anchorClassName="flex"
                returnFocusTo={{ rowSelector: 'li' }}
                trigger={({ arm, isArmed }) => (
                  <IconButton
                    icon={Unplug}
                    label={`Disconnect ${workspace.name}`}
                    tooltip={`Disconnect ${workspace.name}`}
                    variant="ghost"
                    size="xs"
                    iconSize={ICON_SIZE.row}
                    onClick={arm}
                    className={isArmed ? 'text-danger' : 'text-faint-foreground'}
                  />
                )}
              />
            </span>
            <span className="w-20 shrink-0 text-right text-meta text-faint-foreground tabular-nums">
              {lastSeen}
            </span>
          </InteractiveRow>
        )}
      </ObjectMenuTrigger>
    </li>
  );
};
