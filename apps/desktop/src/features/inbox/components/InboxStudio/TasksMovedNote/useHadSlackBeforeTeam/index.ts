import { migrationAppliedAt } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { tauriDatabase } from '../../../../../../shared/lib/db';
import { useAppStore } from '../../../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
};

const TEAM_MIGRATION = 273;

export const useHadSlackBeforeTeam = ({ workspaceId }: Params): boolean => {
  const connectedAt = useAppStore(
    (state) =>
      state.workspaceIntegrations[workspaceId]?.find(({ provider }) => provider === 'slack')
        ?.createdAt ?? null,
  );
  const [teamCameAt, setTeamCameAt] = useState<number | null>(null);
  const hasSlack = connectedAt !== null;

  useEffect(() => {
    if (!hasSlack) {
      return;
    }
    let isLive = true;
    migrationAppliedAt({ db: tauriDatabase, version: TEAM_MIGRATION })
      .then((appliedAt) => {
        if (isLive) {
          setTeamCameAt(appliedAt);
        }
      })
      .catch((error: unknown) => console.warn('reading when Team arrived failed', error));
    return () => {
      isLive = false;
    };
  }, [hasSlack]);

  return connectedAt !== null && teamCameAt !== null && Date.parse(connectedAt) < teamCameAt;
};
