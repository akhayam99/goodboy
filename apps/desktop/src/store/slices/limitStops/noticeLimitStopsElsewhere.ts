import { listLimitContinuationsElsewhere } from '@goodboy/db';
import type { LimitContinuationElsewhere, ProviderRunId, WorkspaceId } from '@goodboy/types';
import { isMainWindow } from '../../../features/workspace/window';
import { tauriDatabase } from '../../../shared/lib/db';
import { ELSEWHERE_NOTICE_AFTER_MS, LATE_START_MAX_MS } from './constants';
import type { LimitStopsDeps } from './types';

type Params = {
  readonly get: LimitStopsDeps['get'];
  readonly workspaceId: WorkspaceId;
  readonly noticed: Set<ProviderRunId>;
};

export const noticeLimitStopsElsewhere = async ({
  get,
  workspaceId,
  noticed,
}: Params): Promise<boolean> => {
  if (!isMainWindow()) {
    return false;
  }
  const waiting = await listLimitContinuationsElsewhere({
    db: tauriDatabase,
    workspaceId,
  });
  const isDue = ({ resetAtMs }: LimitContinuationElsewhere): boolean =>
    resetAtMs <= Date.now() - ELSEWHERE_NOTICE_AFTER_MS;
  const unnoticed = waiting.filter((entry) => !noticed.has(entry.id));
  for (const entry of unnoticed.filter(isDue)) {
    noticed.add(entry.id);
    if (Date.now() - entry.resetAtMs > LATE_START_MAX_MS) {
      continue;
    }
    await get().emitNotification({
      kind: 'error',
      severity: 'warning',
      title: `Ready to continue in ${entry.workspaceName}`,
      body: `${entry.agentName} continues when you open this workspace.`,
      sessionId: entry.sessionId,
      workspaceId: entry.workspaceId,
      coalesceKey: `limit-continue:${entry.id}`,
    });
  }
  return unnoticed.some((entry) => !noticed.has(entry.id));
};
