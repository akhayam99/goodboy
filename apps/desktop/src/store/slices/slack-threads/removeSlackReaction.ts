import { slackRemoveReaction as slackRemoveReactionCall } from '../../../features/integrations/slack/client';
import { runSlackWrite } from './runSlackWrite';
import type { GetFn, SlackReactionParams } from './types';

type Params = {
  readonly get: GetFn;
};

export const removeSlackReaction = ({ get }: Params) => {
  return async ({
    workspaceId,
    channelId,
    threadTs,
    messageTs,
    name,
  }: SlackReactionParams): Promise<void> => {
    await runSlackWrite({
      get,
      workspaceId,
      channelId,
      threadTs,
      write: async () => {
        await slackRemoveReactionCall({ workspaceId, channelId, messageTs, name });
      },
    });
  };
};
