import { useCallback } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { selectStageStudio } from '../../../../shared/navigation/selectStageStudio';
import { useAppStore, type InboxStudioFocus } from '../../../../store';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';
import { PanelBoundary } from '../../PanelBoundary';
import { PlaceStudio } from '../../PlaceStudio';
import { placeStudioOf } from '../../placeStudioOf';
import { StudioFrame } from '../../StudioFrame';
import { LazyWorkspaceBoard } from '../LazyWorkspaceBoard';

type Props = {
  readonly placeId: StagePlaceId;
  readonly workspaceId: WorkspaceId;
  readonly isBoxed: boolean;
  readonly canLeave: boolean;
};

export const StagePlacePage = ({ placeId, workspaceId, isBoxed, canLeave }: Props) => {
  const studio = useAppStore((state) =>
    placeStudioOf({ studio: selectStageStudio({ state, placeId }) }),
  );
  const close = useAppStore((state) => state.closeStudio);
  const amend = useAppStore((state) => state.amendStudio);
  const changeFocus = useCallback(
    (focus: InboxStudioFocus) => amend({ studio: { kind: 'inbox', focus } }),
    [amend],
  );
  if (studio === null) {
    return <LazyWorkspaceBoard workspaceId={workspaceId} />;
  }
  return (
    <StudioFrame
      kind={studio.kind}
      onClose={close}
      placement="cell"
      isBoxed={isBoxed}
      canLeave={canLeave}
    >
      <PanelBoundary leaveLabel="Close" onLeave={close}>
        <PlaceStudio
          workspaceId={workspaceId}
          studio={studio}
          onInboxFocusChange={changeFocus}
          onClose={close}
        />
      </PanelBoundary>
    </StudioFrame>
  );
};
