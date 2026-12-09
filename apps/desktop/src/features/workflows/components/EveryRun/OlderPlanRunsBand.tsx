import type { WorkspaceId } from '@goodboy/types';
import { OrchestratorModelPickRow } from '../../../providers/defaultsPanelSurfaces';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const OlderPlanRunsBand = ({ workspaceId }: Props) => (
  <OrchestratorModelPickRow workspaceId={workspaceId} />
);
