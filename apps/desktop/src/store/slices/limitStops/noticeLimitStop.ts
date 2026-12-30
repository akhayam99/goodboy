import type { WorkspaceId } from '@goodboy/types';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = {
  readonly get: LimitStopsDeps['get'];
  readonly workspaceId: WorkspaceId;
  readonly stop: Pick<LimitStop, 'runId' | 'agentId' | 'sessionId'>;
  readonly title: string;
  readonly ending: string;
};

export const noticeLimitStop = async ({
  get,
  workspaceId,
  stop,
  title,
  ending,
}: Params): Promise<void> => {
  const { agentId, sessionId, runId } = stop;
  const agent = (get().sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  await get().emitNotification({
    kind: 'error',
    severity: 'warning',
    title,
    body: `${agent?.name ?? 'The agent'} ${ending}`,
    sessionId,
    workspaceId,
    action: { kind: 'open-agent', sessionId, agentId },
    coalesceKey: `limit-continue:${runId}`,
  });
};
