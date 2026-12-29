import type { WorkspaceId } from '@goodboy/types';
import { toCommandError } from '../../../shared/lib/invokeCommand';
import { appendAttribution } from '../../../shared/utils/attribution';
import { slackAddReaction, slackPostReply } from './client';
import type { SlackDraftTarget } from './slackDraftTargetOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly target: SlackDraftTarget;
  readonly body: string;
  readonly isSigned: boolean;
};

export const postSlackDraft = async ({
  workspaceId,
  target,
  body,
  isSigned,
}: Params): Promise<void> => {
  if (target.kind === 'reply') {
    const { channelId, threadTs } = target;
    const text = appendAttribution({ body, isEnabled: isSigned, syntax: 'mrkdwn' });
    await slackPostReply({ workspaceId, channelId, threadTs, text });
    return;
  }
  try {
    const { channelId, messageTs } = target;
    await slackAddReaction({ workspaceId, channelId, messageTs, name: body });
  } catch (error: unknown) {
    if (!toCommandError(error).message.includes('already_reacted')) {
      throw error;
    }
  }
};
