import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { openChannelsOf } from '../look/openChannelsOf';
import { slackBindingOf } from '../look/slackBindingOf';
import { teamAgentRepliesOf } from '../rows/teamAgentRepliesOf';
import { teamThreadsOf } from '../rows/teamThreadsOf';
import { isSignedByGoodboy } from './isSignedByGoodboy';
import { ownFeedOf } from './ownFeedOf';
import { ownWordsOf } from './ownWordsOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds'>;
  readonly workspaceId: WorkspaceId;
};

const MAX_MESSAGES = 60;

export const ownMessagesOf = ({ state, workspaceId }: Params): ReadonlyArray<string> => {
  const feed = ownFeedOf({ state, workspaceId });
  const slack = slackBindingOf({ state, workspaceId });
  if (feed === null || slack === null) {
    return [];
  }
  const { userId } = feed.person;
  const writes = feed.agentWrites;
  const agentSignature = slack.config.signature.text;
  const written = openChannelsOf({ state, workspaceId }).flatMap((channel) => {
    const agentReplies = teamAgentRepliesOf({ channel, userId, writes });
    return teamThreadsOf({ channel, userId, writes, agentReplies }).flatMap(({ messages }) =>
      messages.filter(
        ({ author, isRobot, isPostedByApp, isAttachmentText, text }) =>
          author === 'me' &&
          !isRobot &&
          !isPostedByApp &&
          !isAttachmentText &&
          !isSignedByGoodboy({ text, agentSignature }),
      ),
    );
  });
  const own: Array<string> = [];
  for (const { text } of written.sort((left, right) => (left.ts > right.ts ? -1 : 1))) {
    const words = ownWordsOf({ text });
    if (words !== null) {
      own.push(words);
    }
    if (own.length === MAX_MESSAGES) {
      break;
    }
  }
  return own;
};
