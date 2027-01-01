import type { WorkspaceId } from '@goodboy/types';
import { selectStageStudio } from '../../../../shared/navigation/selectStageStudio';
import { useAppStore } from '../../../../store';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';
import { PanelBoundary } from '../../PanelBoundary';
import { PlaceStudio } from '../../PlaceStudio';
import { StudioFrame } from '../../StudioFrame';
import { LazyWorkspaceBoard } from '../LazyWorkspaceBoard';

type Props = {
  readonly placeId: StagePlaceId;
  readonly workspaceId: WorkspaceId;
  readonly canLeave: boolean;
};

export const StagePlacePage = ({ placeId, workspaceId, canLeave }: Props) => {
  const studio = useAppStore((state) => selectStageStudio({ state, placeId }));
  const close = useAppStore((state) => state.closeStudio);
  if (studio === null || (studio.kind !== 'mail' && studio.kind !== 'team')) {
    return <LazyWorkspaceBoard workspaceId={workspaceId} />;
  }
  return (
    <StudioFrame kind={studio.kind} onClose={close} placement="cell" canLeave={canLeave}>
      <PanelBoundary leaveLabel="Close" onLeave={close}>
        <PlaceStudio workspaceId={workspaceId} studio={studio} onClose={close} />
      </PanelBoundary>
    </StudioFrame>
  );
};
