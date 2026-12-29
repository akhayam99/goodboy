import type { SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';

export type TeamPersonFace = {
  readonly name: string;
  readonly avatarUrl: string | null;
};

export type TeamWords = {
  readonly people: ReadonlyMap<string, TeamPersonFace>;
  readonly userNames: ReadonlyMap<string, string>;
  readonly channelNames: ReadonlyMap<string, string>;
  readonly emoji: SlackEmojiTable;
};
