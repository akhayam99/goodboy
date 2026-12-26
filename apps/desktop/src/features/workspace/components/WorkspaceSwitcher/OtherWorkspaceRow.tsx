import { AppWindow } from '@goodboy/ui/icons';
import { ICON_SIZE, IconButton, Kbd, SelectableRow, TruncatedText, cn } from '@goodboy/ui';
import type { Workspace } from '@goodboy/types';
import { useWorkspaceAttentionEntry, useWorkspaceHasUnread } from '../../../../store';
import { shortcutGlyphs, type ShortcutId } from '../../../../shared/keyboard/registry';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { NEW_WINDOW_TOOLTIP } from '../../newWindowTooltip';
import { SWITCHER_ROW } from './switcherRowClass';
import { useWorkspaceWindowState } from './useWorkspaceWindowState';
import { WorkspaceTile } from './WorkspaceTile';
import { WorkspaceWaits } from './WorkspaceWaits';
import { workspaceWaitOf } from './workspaceWaitOf';

type Props = {
  readonly workspace: Workspace;
  readonly isActive: boolean;
  readonly digitShortcut: ShortcutId | null;
  readonly onFocus: () => void;
  readonly onOpen: () => void;
  readonly onOpenNewWindow: () => void;
};

export const OtherWorkspaceRow = ({
  workspace,
  isActive,
  digitShortcut,
  onFocus,
  onOpen,
  onOpenNewWindow,
}: Props) => {
  const windowState = useWorkspaceWindowState({ workspaceId: workspace.id });
  const wait = workspaceWaitOf({
    attention: useWorkspaceAttentionEntry({ workspaceId: workspace.id }),
    hasUnread: useWorkspaceHasUnread(workspace.id),
    isInOtherWindow: windowState === 'other-window',
  });
  const menu = useObjectMenuTrigger({
    target: { kind: 'workspace', facts: { name: workspace.name, onOpen, onOpenNewWindow } },
    anchorKey: `workspace-row:${workspace.id}`,
  });

  return (
    <div
      data-workspace-row={workspace.name}
      className={cn(
        'flex min-w-0 items-center rounded-md pr-1',
        isActive ? 'bg-hover' : 'hover:bg-hover',
      )}
    >
      <SelectableRow
        selected={false}
        ariaLabel={
          wait === null
            ? `Switch to ${workspace.name}`
            : `Switch to ${workspace.name}, ${wait.spoken}`
        }
        tabIndex={isActive ? 0 : -1}
        onFocus={onFocus}
        onClick={onOpen}
        menu={menu}
        dataAttributes={{ 'data-switcher-target': workspace.id }}
        className={cn(SWITCHER_ROW, 'flex-1 hover:bg-transparent')}
      >
        <WorkspaceTile workspace={workspace} />
        <TruncatedText className="min-w-0 flex-1 text-foreground">{workspace.name}</TruncatedText>
        {wait === null ? null : <WorkspaceWaits wait={wait} />}
        {digitShortcut === null ? null : <Kbd look="inline">{shortcutGlyphs(digitShortcut)}</Kbd>}
      </SelectableRow>
      <IconButton
        icon={AppWindow}
        label={`Open ${workspace.name} in a new window`}
        tooltip={NEW_WINDOW_TOOLTIP}
        shortcut="composer.submit"
        size="xs"
        iconSize={ICON_SIZE.row}
        tabIndex={isActive ? 0 : -1}
        onClick={onOpenNewWindow}
        className="shrink-0 text-faint-foreground"
      />
    </div>
  );
};
