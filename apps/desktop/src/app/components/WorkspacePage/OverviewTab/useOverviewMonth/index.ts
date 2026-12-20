import type { WorkspaceId } from '@goodboy/types';
import { useImpactMetrics } from '../../../../../features/impact/hooks/useImpactMetrics';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type OverviewMonth = {
  readonly sessions: number | null;
  readonly merged: number | null;
};

export const useOverviewMonth = ({ workspaceId }: Params): OverviewMonth => {
  const metrics = useImpactMetrics({ workspaceId, windowId: 'last30', isCountsOnly: true });
  return {
    sessions: metrics.overview.data?.sessionCount ?? null,
    merged: metrics.pullRequests.data?.merged ?? null,
  };
};
