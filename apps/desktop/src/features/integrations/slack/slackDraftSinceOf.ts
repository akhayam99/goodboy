import type { WorkspaceId } from '@goodboy/types';
import { slackGetThread } from './client';
import { newestSlackTsOf } from './newestSlackTsOf';
import type { SlackDraftTarget } from './slackDraftTargetOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly target: SlackDraftTarget;
};

export const slackDraftSinceOf = async ({ workspaceId, target }: Params): Promise<string> => {
  if (target.kind === 'reaction') {
    return target.messageTs;
  }
  const { channelId, threadTs } = target;
  const messages = await slackGetThread({ workspaceId, channelId, threadTs });
  return newestSlackTsOf({ messages, threadTs });
};
