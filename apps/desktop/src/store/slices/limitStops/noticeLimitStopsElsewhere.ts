import { listLimitContinuationsElsewhere } from '@goodboy/db';
import type { ProviderRunId, WorkspaceId } from '@goodboy/types';
import { isMainWindow } from '../../../features/workspace/window';
import { tauriDatabase } from '../../../shared/lib/db';
import { ELSEWHERE_NOTICE_AFTER_MS } from './constants';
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
}: Params): Promise<void> => {
  if (!isMainWindow()) {
    return;
  }
  const waiting = await listLimitContinuationsElsewhere({
    db: tauriDatabase,
    workspaceId,
    dueBeforeMs: Date.now() - ELSEWHERE_NOTICE_AFTER_MS,
  });
  for (const entry of waiting) {
    if (noticed.has(entry.id)) {
      continue;
    }
    noticed.add(entry.id);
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
};
