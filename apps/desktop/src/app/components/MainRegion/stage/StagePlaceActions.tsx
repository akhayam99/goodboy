import { IconButton, OverflowMenu, type MenuEntry } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import { StageRestoreButton } from '../../StageRestoreButton';
import { useAppStore } from '../../../../store';
import { closeStageView } from '../../../../shared/navigation/closeStageView';
import { stagePlaceTitleOf } from '../../../../shared/navigation/stagePlaceTitleOf';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';
import { useStagePlaceEntries } from '../../../hooks/useStagePlaceEntries';

type Props = {
  readonly placeId: StagePlaceId;
  readonly canClose: boolean;
};

export const StagePlaceActions = ({ placeId, canClose }: Props) => {
  const entries: ReadonlyArray<MenuEntry> = useStagePlaceEntries({ placeId });
  const isMaximized = useAppStore(
    (state) =>
      state.currentWorkspaceId !== null &&
      state.shellStageMaximized[state.currentWorkspaceId] === placeId,
  );
  const title = stagePlaceTitleOf({ placeId });
  return (
    <>
      {isMaximized ? (
        <StageRestoreButton viewId={placeId} />
      ) : (
        <OverflowMenu entries={entries} label={`More on ${title}`} />
      )}
      {canClose ? (
        <IconButton
          icon={X}
          size="xs"
          label={`Close ${title}`}
          shortcut="app.close"
          onClick={() => void closeStageView({ viewId: placeId })}
        />
      ) : null}
    </>
  );
};
