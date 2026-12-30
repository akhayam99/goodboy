import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { teamReader } from './teamReader';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const retryTeamRead = async ({ workspaceId }: Params): Promise<void> => {
  const { teamFeeds, teamFailures, lookAtTeamAgain } = useAppStore.getState();
  if (teamFeeds[workspaceId] === undefined || teamFailures[workspaceId] !== undefined) {
    lookAtTeamAgain({ workspaceId });
    return;
  }
  try {
    await teamReader.watch({ workspaceId });
  } catch (error: unknown) {
    console.warn('reading Slack again failed', error);
    lookAtTeamAgain({ workspaceId });
  }
};
