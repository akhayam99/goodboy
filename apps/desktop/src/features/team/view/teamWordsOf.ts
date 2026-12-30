import type { SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';
import type { SlackUser } from '../../integrations/slack/client';
import { slackUserNames } from '../../integrations/slack/nameMaps';
import type { TeamTalkWith, TeamWords } from './teamWordsTypes';

type NamedChannel = {
  readonly channelId: string;
  readonly name: string;
  readonly talk: TeamTalkWith;
};

type Params = {
  readonly users: ReadonlyArray<SlackUser>;
  readonly channels: ReadonlyArray<NamedChannel>;
  readonly emoji: SlackEmojiTable;
};

export const teamWordsOf = ({ users, channels, emoji }: Params): TeamWords => ({
  people: new Map(users.map(({ id, name, avatarUrl }) => [id, { name, avatarUrl }])),
  userNames: slackUserNames({ users }),
  channelNames: new Map(channels.map(({ channelId, name }) => [channelId, name])),
  channelWith: new Map(channels.map(({ channelId, talk }) => [channelId, talk])),
  emoji,
});
