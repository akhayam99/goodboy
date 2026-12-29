import { slackEmojiOf, type SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';

type Params = {
  readonly text: string;
  readonly emoji: SlackEmojiTable;
};

const NAME_PATTERN = /:([a-z0-9_+'-]{1,80}(?:::skin-tone-[2-6])?):/g;

export const withSlackEmoji = ({ text, emoji }: Params): string =>
  emoji.size === 0
    ? text
    : text.replace(
        NAME_PATTERN,
        (whole: string, name: string) => slackEmojiOf({ name, emoji }) ?? whole,
      );
