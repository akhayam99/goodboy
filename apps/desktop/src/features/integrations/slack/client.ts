import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { IntegrationCredentialId, IsoDateTime, WorkspaceId } from '@goodboy/types';
import { createJoinedReads } from './createJoinedReads';
import { limitSlackRead } from './slackReadLimiter';

export type SlackConnection = {
  readonly teamId: string;
  readonly teamName: string;
  readonly userId: string;
  readonly userName: string;
};

export type SlackChannelKind = 'public' | 'private' | 'direct' | 'group';

export type SlackChannel = {
  readonly id: string;
  readonly name: string;
  readonly isMember: boolean;
  readonly kind: SlackChannelKind;
  readonly topic: string | null;
  readonly memberCount: number | null;
};

export type SlackChannelInfo = {
  readonly id: string;
  readonly name: string;
  readonly kind: SlackChannelKind;
  readonly lastRead: string | null;
};

export type SlackReaction = {
  readonly name: string;
  readonly count: number;
  readonly users: ReadonlyArray<string>;
};

export type SlackMessage = {
  readonly ts: string;
  readonly threadTs: string | null;
  readonly userId: string | null;
  readonly botId: string | null;
  readonly text: string;
  readonly subtype: string | null;
  readonly replyCount: number;
  readonly replyUserCount: number;
  readonly postedAt: IsoDateTime | null;
  readonly latestReplyAt: IsoDateTime | null;
  readonly latestReplyTs: string | null;
  readonly lastRead: string | null;
  readonly reactions: ReadonlyArray<SlackReaction>;
};

export type SlackUser = {
  readonly id: string;
  readonly name: string;
  readonly isBot: boolean;
  readonly isDeleted: boolean;
  readonly avatarUrl: string | null;
};

type ValidateParams = {
  readonly credentialId: IntegrationCredentialId;
  readonly userToken: string | null;
};

export const slackValidateConnection = async ({
  credentialId,
  userToken,
}: ValidateParams): Promise<SlackConnection> =>
  invokeCommand<SlackConnection>('slack_validate_connection', { credentialId, userToken });

type ConnectParams = {
  readonly credentialId: IntegrationCredentialId;
  readonly userToken: string | null;
};

export const slackConnect = async ({ credentialId, userToken }: ConnectParams): Promise<void> => {
  await invokeCommand('slack_connect', { credentialId, userToken });
};

type WorkspaceParams = {
  readonly workspaceId: WorkspaceId;
};

const channelReads = createJoinedReads<ReadonlyArray<SlackChannel>>();
const userReads = createJoinedReads<ReadonlyArray<SlackUser>>();
const headReads = createJoinedReads<ReadonlyArray<SlackMessage>>();

export const slackListChannels = async ({
  workspaceId,
}: WorkspaceParams): Promise<ReadonlyArray<SlackChannel>> =>
  channelReads.join({
    key: workspaceId,
    read: () =>
      limitSlackRead({
        read: () =>
          invokeCommand<ReadonlyArray<SlackChannel>>('slack_list_channels', { workspaceId }),
      }),
  });

export const slackListUsers = async ({
  workspaceId,
}: WorkspaceParams): Promise<ReadonlyArray<SlackUser>> =>
  userReads.join({
    key: workspaceId,
    read: () =>
      limitSlackRead({
        read: () => invokeCommand<ReadonlyArray<SlackUser>>('slack_list_users', { workspaceId }),
      }),
  });

type ChannelParams = WorkspaceParams & {
  readonly channelId: string;
};

export const slackListThreadHeads = async ({
  workspaceId,
  channelId,
}: ChannelParams): Promise<ReadonlyArray<SlackMessage>> =>
  headReads.join({
    key: `${workspaceId}:${channelId}`,
    read: () =>
      limitSlackRead({
        read: () =>
          invokeCommand<ReadonlyArray<SlackMessage>>('slack_list_thread_heads', {
            workspaceId,
            channelId,
          }),
      }),
  });

export const slackListChannelMessages = async ({
  workspaceId,
  channelId,
}: ChannelParams): Promise<ReadonlyArray<SlackMessage>> =>
  limitSlackRead({
    read: () =>
      invokeCommand<ReadonlyArray<SlackMessage>>('slack_list_channel_messages', {
        workspaceId,
        channelId,
      }),
  });

export const slackChannelInfo = async ({
  workspaceId,
  channelId,
}: ChannelParams): Promise<SlackChannelInfo> =>
  limitSlackRead({
    read: () => invokeCommand<SlackChannelInfo>('slack_channel_info', { workspaceId, channelId }),
  });

type ThreadParams = ChannelParams & {
  readonly threadTs: string;
};

export const slackGetThread = async ({
  workspaceId,
  channelId,
  threadTs,
}: ThreadParams): Promise<ReadonlyArray<SlackMessage>> =>
  limitSlackRead({
    isFirst: true,
    read: () =>
      invokeCommand<ReadonlyArray<SlackMessage>>('slack_get_thread', {
        workspaceId,
        channelId,
        threadTs,
      }),
  });

type HasReplyParams = ThreadParams & {
  readonly sinceTs: string;
  readonly texts: ReadonlyArray<string>;
};

export const slackHasReply = async ({
  workspaceId,
  channelId,
  threadTs,
  sinceTs,
  texts,
}: HasReplyParams): Promise<boolean> =>
  limitSlackRead({
    isFirst: true,
    read: () =>
      invokeCommand<boolean>('slack_has_reply', {
        workspaceId,
        channelId,
        threadTs,
        sinceTs,
        texts,
      }),
  });

type MessageParams = ChannelParams & {
  readonly messageTs: string;
};

export const slackGetPermalink = async ({
  workspaceId,
  channelId,
  messageTs,
}: MessageParams): Promise<string> =>
  limitSlackRead({
    read: () => invokeCommand<string>('slack_get_permalink', { workspaceId, channelId, messageTs }),
  });

type ReplyParams = ThreadParams & {
  readonly text: string;
};

export const slackPostReply = async ({
  workspaceId,
  channelId,
  threadTs,
  text,
}: ReplyParams): Promise<SlackMessage> => {
  try {
    return await invokeCommand<SlackMessage>('slack_post_reply', {
      workspaceId,
      channelId,
      threadTs,
      text,
    });
  } finally {
    headReads.forget();
  }
};

type ReactionParams = MessageParams & {
  readonly name: string;
};

export const slackAddReaction = async ({
  workspaceId,
  channelId,
  messageTs,
  name,
}: ReactionParams): Promise<void> => {
  await invokeCommand('slack_add_reaction', { workspaceId, channelId, messageTs, name });
};

export const slackRemoveReaction = async ({
  workspaceId,
  channelId,
  messageTs,
  name,
}: ReactionParams): Promise<void> => {
  await invokeCommand('slack_remove_reaction', { workspaceId, channelId, messageTs, name });
};
