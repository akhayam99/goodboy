import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { workspaceReposOf } from '../../../store/slices/repo-divergence/workspaceReposOf';
import { pullFailuresKeyOf } from './pullFailuresKeyOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const settlePullFailures = async ({ workspaceId }: Params): Promise<void> => {
  const { projects, repoPull, resolveNotifications } = useAppStore.getState();
  const isRefusalLeft = workspaceReposOf({ projects, workspaceId }).some(
    ({ id }) => repoPull[id]?.kind === 'refused',
  );
  if (isRefusalLeft) {
    return;
  }
  await resolveNotifications([pullFailuresKeyOf({ workspaceId })]);
};
