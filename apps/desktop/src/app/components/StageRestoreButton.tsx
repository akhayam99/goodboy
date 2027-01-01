import { IconButton } from '@goodboy/ui';
import { Restore } from '@goodboy/ui/icons';
import { useAppStore } from '../../store';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';

type Props = {
  readonly viewId: StageViewId;
};

export const StageRestoreButton = ({ viewId }: Props) => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const isMaximized = useAppStore(
    (state) =>
      state.currentWorkspaceId !== null &&
      state.shellStageMaximized[state.currentWorkspaceId] === viewId,
  );
  const setMaximized = useAppStore((state) => state.setStageMaximized);
  if (workspaceId === null || !isMaximized) {
    return null;
  }
  return (
    <IconButton
      icon={Restore}
      label="Restore the layout"
      shortcut="dock.maximize"
      size="xs"
      data-session-restore=""
      onClick={() => setMaximized({ workspaceId, viewId: null })}
    />
  );
};
