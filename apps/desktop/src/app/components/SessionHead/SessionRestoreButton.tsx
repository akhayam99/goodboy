import { IconButton } from '@goodboy/ui';
import { Restore } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';

type Props = {
  readonly sessionId: SessionId;
};

export const SessionRestoreButton = ({ sessionId }: Props) => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const isMaximized = useAppStore(
    (state) =>
      state.currentWorkspaceId !== null &&
      state.shellStageMaximized[state.currentWorkspaceId] === sessionId,
  );
  const setMaximized = useAppStore((state) => state.setStageMaximized);
  if (workspaceId === null || !isMaximized) {
    return null;
  }
  return (
    <IconButton
      icon={Restore}
      label="Restore the sessions"
      shortcut="dock.maximize"
      size="xs"
      data-session-restore=""
      onClick={() => setMaximized({ workspaceId, sessionId: null })}
    />
  );
};
