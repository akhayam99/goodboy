import type { SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';
import type { TeamChannelKind } from '../rows/teamSnapshot';

export type TeamPersonFace = {
  readonly name: string;
  readonly avatarUrl: string | null;
};

export type TeamTalkWith = {
  readonly kind: TeamChannelKind;
  readonly userIds: ReadonlyArray<string>;
};

export type TeamWords = {
  readonly people: ReadonlyMap<string, TeamPersonFace>;
  readonly userNames: ReadonlyMap<string, string>;
  readonly channelNames: ReadonlyMap<string, string>;
  readonly channelWith: ReadonlyMap<string, TeamTalkWith>;
  readonly emoji: SlackEmojiTable;
};
