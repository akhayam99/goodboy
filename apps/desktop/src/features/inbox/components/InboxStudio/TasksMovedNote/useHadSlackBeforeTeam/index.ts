import type { WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { useAppStore } from '../../../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useHadSlackBeforeTeam = ({ workspaceId }: Params): boolean => {
  const connectedAt = useAppStore(
    (state) =>
      state.workspaceIntegrations[workspaceId]?.find(({ provider }) => provider === 'slack')
        ?.createdAt ?? null,
  );
  const teamCameAt = useAppStore((state) => state.teamCameAt);
  const loadTeamCameAt = useAppStore((state) => state.loadTeamCameAt);
  const isAsking = connectedAt !== null && teamCameAt === null;

  useEffect(() => {
    if (!isAsking) {
      return;
    }
    loadTeamCameAt().catch((error: unknown) =>
      console.warn('reading when Team arrived failed', error),
    );
  }, [isAsking, loadTeamCameAt]);

  return connectedAt !== null && teamCameAt !== null && Date.parse(connectedAt) < teamCameAt;
};
