import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import type { PullOutcome } from './pullBaseInRepos';
import { pullFailuresKeyOf } from './pullFailuresKeyOf';

type RetryParams = {
  readonly projectIds: ReadonlyArray<ProjectId>;
};

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly outcomes: ReadonlyArray<PullOutcome>;
  readonly retry: (params: RetryParams) => Promise<boolean>;
};

export const reportPullFailures = async ({
  workspaceId,
  outcomes,
  retry,
}: Params): Promise<void> => {
  const failed = outcomes.flatMap((outcome) => (outcome.kind === 'updated' ? [] : [outcome]));
  const [first, ...others] = failed;
  if (first === undefined) {
    return;
  }
  await useAppStore.getState().reportError({
    title:
      others.length === 0
        ? `Couldn't pull ${first.name}`
        : `Couldn't pull ${failed.length} projects`,
    error:
      others.length === 0
        ? first.reason
        : failed.map(({ name, reason }) => `${name}: ${reason}`).join('\n'),
    severity: 'warning',
    recovery: CHECK_STATE,
    stays: '',
    workspaceId,
    coalesceKey: pullFailuresKeyOf({ workspaceId }),
    retry: () => retry({ projectIds: failed.map(({ projectId }) => projectId) }),
  });
};
