import { Button, TruncatedText, cn } from '@goodboy/ui';
import type { Workspace } from '@goodboy/types';
import { SWITCHER_ROW } from './switcherRowClass';
import { WorkspaceTile } from './WorkspaceTile';

type Props = {
  readonly workspace: Workspace;
  readonly isActive: boolean;
  readonly isReconnecting: boolean;
  readonly onFocus: () => void;
  readonly onReconnect: () => void;
};

export const DisconnectedWorkspaceRow = ({
  workspace,
  isActive,
  isReconnecting,
  onFocus,
  onReconnect,
}: Props) => (
  <div
    data-workspace-row={workspace.name}
    data-disconnected=""
    className={cn('flex rounded-md pr-1', SWITCHER_ROW, isActive && 'bg-hover')}
  >
    <WorkspaceTile workspace={workspace} isDimmed />
    <TruncatedText className="min-w-0 flex-1 text-muted-foreground">{workspace.name}</TruncatedText>
    <Button
      variant="secondary"
      size="xs"
      className="shrink-0"
      isBusy={isReconnecting}
      busyLabel="Reconnecting"
      aria-label={`Reconnect ${workspace.name}`}
      data-switcher-target={workspace.id}
      tabIndex={isActive ? 0 : -1}
      onFocus={onFocus}
      onClick={onReconnect}
    >
      Reconnect
    </Button>
  </div>
);
