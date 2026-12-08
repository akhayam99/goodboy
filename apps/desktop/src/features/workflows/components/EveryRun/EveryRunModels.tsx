import type { WorkspaceId } from '@goodboy/types';
import { useHasPlanRuns } from '../../../providers/defaultsPanelSurfaces';
import { OlderPlanRunsBand } from './OlderPlanRunsBand';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const EveryRunModels = ({ workspaceId }: Props) => {
  const hasPlanRuns = useHasPlanRuns({ workspaceId });

  return hasPlanRuns ? <OlderPlanRunsBand workspaceId={workspaceId} /> : null;
};
