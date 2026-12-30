import {
  slackHasReply,
  slackPostReply,
  type SlackMessage,
} from '../../../features/integrations/slack/client';
import { isSlackRefusal } from '../../../features/integrations/slack/isSlackRefusal';
import { newestSlackTsOf } from '../../../features/integrations/slack/newestSlackTsOf';
import { slackRefusalOf } from '../../../features/integrations/slack/slackRefusalOf';
import type { SlackRefusal } from '../../../features/integrations/slack/slackRefusalTypes';
import { slackUnsureOf } from '../../../features/integrations/slack/slackUnsureOf';
import type { TeamMessage } from '../../../features/team/rows/teamSnapshot';
import { TEAM_TALK } from '../../../features/team/rows/TEAM_TALK';
import { hasOpenChoice } from '../../../features/team/work/hasOpenChoice';
import { appendAttribution, isAttributionEnabled } from '../../../shared/utils/attribution';
import type { SliceDeps } from '../../slice-types';
import { changeTeamFeed } from './changeTeamFeed';
import { putTeamReply } from './putTeamReply';
import type { TeamFeed, TeamReply } from './state';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamThreadParams } from './types';
import { withTeamReply } from './withTeamReply';

type Outcome =
  | { readonly kind: 'sent'; readonly message: SlackMessage | null }
  | { readonly kind: 'refused' | 'unsure'; readonly refusal: SlackRefusal };

type Look = 'there' | 'missing' | 'failed';

type LookParams = TeamThreadParams & {
  readonly text: string;
  readonly signedText: string;
  readonly sinceTs: string;
};

type PostParams = LookParams & {
  readonly isAgain: boolean;
};

type SinceParams = Pick<TeamThreadParams, 'channelId' | 'threadTs'> & {
  readonly feed: TeamFeed | undefined;
};

type SentParams = {
  readonly message: SlackMessage;
  readonly threadTs: string;
};

const sinceTsOf = ({ feed, channelId, threadTs }: SinceParams): string => {
  const channel = feed?.channels.find((candidate) => candidate.channelId === channelId);
  if (threadTs === TEAM_TALK) {
    return newestSlackTsOf({ messages: channel?.messages ?? [], threadTs });
  }
  const thread = channel?.threads.find((candidate) => candidate.threadTs === threadTs);
  return newestSlackTsOf({ messages: thread?.messages ?? [], threadTs });
};

const lookFor = async ({
  workspaceId,
  channelId,
  threadTs,
  text,
  signedText,
  sinceTs,
}: LookParams): Promise<Look> => {
  try {
    const texts = [text, signedText];
    const isThere = await slackHasReply({ workspaceId, channelId, threadTs, sinceTs, texts });
    return isThere ? 'there' : 'missing';
  } catch (error: unknown) {
    console.warn('looking for a Slack reply failed', error);
    return 'failed';
  }
};

const post = async ({ isAgain, ...look }: PostParams): Promise<Outcome> => {
  const { workspaceId, channelId, threadTs, signedText } = look;
  const before = isAgain ? await lookFor(look) : 'missing';
  if (before === 'there') {
    return { kind: 'sent', message: null };
  }
  if (before === 'failed') {
    return { kind: 'unsure', refusal: slackUnsureOf({ error: null }) };
  }
  try {
    const message = await slackPostReply({ workspaceId, channelId, threadTs, text: signedText });
    return { kind: 'sent', message };
  } catch (error: unknown) {
    if (isSlackRefusal({ error })) {
      const refusal = slackRefusalOf({ error, act: 'reply' });
      return { kind: isAgain ? 'unsure' : 'refused', refusal };
    }
    return (await lookFor(look)) === 'there'
      ? { kind: 'sent', message: null }
      : { kind: 'unsure', refusal: slackUnsureOf({ error }) };
  }
};

const sentMessageOf = ({ message, threadTs }: SentParams): TeamMessage => {
  const { ts, userId, botId, text, subtype, reactions } = message;
  return {
    ts,
    threadTs: threadTs === TEAM_TALK ? null : threadTs,
    userId,
    robotName: null,
    isRobot: false,
    isPostedByApp: botId !== null,
    isAttachmentText: false,
    text,
    fileNames: [],
    subtype,
    replyCount: 0,
    latestReplyTs: null,
    reactions,
  };
};

export const sendTeamReply = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, channelId, threadTs }: TeamThreadParams): Promise<boolean> => {
    const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
    const { teamReplies, teamFeeds, workspaceOverrides } = get();
    const reply = teamReplies[key];
    const text = reply?.text.trim() ?? '';
    if (reply === undefined || reply.step === 'sending' || text === '') {
      return false;
    }
    const isDrafted = reply.draft !== null;
    if (isDrafted && hasOpenChoice({ text })) {
      return false;
    }
    const sinceTs =
      reply.sinceTs ?? sinceTsOf({ feed: teamFeeds[workspaceId], channelId, threadTs });
    const sending: TeamReply = { ...reply, step: 'sending', refusal: null, sinceTs };
    putTeamReply({ set, key, reply: sending });
    const outcome = await post({
      workspaceId,
      channelId,
      threadTs,
      text,
      signedText: appendAttribution({
        body: text,
        isEnabled:
          isDrafted && isAttributionEnabled({ overrides: workspaceOverrides[workspaceId] }),
        syntax: 'mrkdwn',
      }),
      sinceTs,
      isAgain: reply.step === 'unsure',
    });
    if (get().teamReplies[key] !== sending) {
      return outcome.kind === 'sent';
    }
    if (outcome.kind !== 'sent') {
      const { kind: step, refusal } = outcome;
      putTeamReply({ set, key, reply: { ...reply, step, refusal, sinceTs } });
      return false;
    }
    const { message } = outcome;
    if (message !== null) {
      changeTeamFeed({
        set,
        workspaceId,
        now: Date.now(),
        channels: ({ channels }) =>
          withTeamReply({
            channels,
            channelId,
            threadTs,
            message: sentMessageOf({ message, threadTs }),
          }),
      });
    }
    putTeamReply({ set, key, reply: null });
    return true;
  };
};
