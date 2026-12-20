import { useEffect, useState } from 'react';
import { getImpactOverview, getPullRequestOutcomes } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { impactWindowMs, impactWindowStart } from '../../../../../features/impact/lib';
import { tauriDatabase } from '../../../../../shared/lib/db';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type OverviewMonth = {
  readonly sessions: number | null;
  readonly merged: number | null;
};

const EMPTY_MONTH: OverviewMonth = { sessions: null, merged: null };

export const useOverviewMonth = ({ workspaceId }: Params): OverviewMonth => {
  const [month, setMonth] = useState<OverviewMonth>(EMPTY_MONTH);

  useEffect(() => {
    let isLatest = true;
    setMonth(EMPTY_MONTH);
    const query = {
      db: tauriDatabase,
      workspaceId,
      sinceMs: impactWindowStart({ windowId: 'last30', nowMs: Date.now() }),
      windowMs: impactWindowMs({ windowId: 'last30' }) ?? undefined,
    };
    void Promise.allSettled([getImpactOverview(query), getPullRequestOutcomes(query)]).then(
      ([overview, pullRequests]) => {
        if (!isLatest) {
          return;
        }
        setMonth({
          sessions: overview.status === 'fulfilled' ? overview.value.sessionCount : null,
          merged: pullRequests.status === 'fulfilled' ? pullRequests.value.merged : null,
        });
      },
    );
    return () => {
      isLatest = false;
    };
  }, [workspaceId]);

  return month;
};
