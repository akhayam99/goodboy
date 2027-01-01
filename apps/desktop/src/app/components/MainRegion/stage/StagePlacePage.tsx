import type { WorkspaceId } from '@goodboy/types';
import type { StagePlaceId } from '../../../../store/slices/shellStage/stagePlaceIds';
import { LazyWorkspaceBoard } from '../LazyWorkspaceBoard';

type Props = {
  readonly placeId: StagePlaceId;
  readonly workspaceId: WorkspaceId;
};

export const StagePlacePage = ({ placeId, workspaceId }: Props) => {
  switch (placeId) {
    case '@board':
      return <LazyWorkspaceBoard workspaceId={workspaceId} />;
    default: {
      const unreachable: never = placeId;
      return unreachable;
    }
  }
};
