import { maskSlackParts } from './maskSlackParts';
import { slackCodeTextOf } from './slackCodeTextOf';
import type { SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';
import type { SlackEntity } from './slackEntityOf';
import { slackMarkdownLinesOf } from './slackMarkdownLinesOf';
import { slackMarkdownWordsOf } from './slackMarkdownWordsOf';
import { slackPiecesOf } from './slackPiecesOf';
import { SLACK_STYLES } from './SLACK_STYLES';
import { slackUnescaped } from './slackUnescaped';
import { withSlackEmoji } from './withSlackEmoji';

type Params = {
  readonly text: string;
  readonly userNames?: ReadonlyMap<string, string>;
  readonly channelNames?: ReadonlyMap<string, string>;
  readonly emoji?: SlackEmojiTable;
};

type WordsParams = Required<Params>;

type EntityParams = {
  readonly entity: SlackEntity;
  readonly emoji: SlackEmojiTable;
};

type ItalicParams = {
  readonly words: string;
};

const NONE: ReadonlyMap<string, string> = new Map();
const BOLD = '\u0001';
const STRIKE = '\u0002';
const ITALIC = '\u0003';
const ITALIC_STAR = '\u0004';

const italicOf = ({ words }: ItalicParams): string => {
  const mark = words.includes('\u0000') && !words.includes(BOLD) ? ITALIC_STAR : ITALIC;
  return `${mark}${words}${mark}`;
};

const entityMarkdownOf = ({ entity, emoji }: EntityParams): string => {
  const label = withSlackEmoji({ text: entity.text, emoji });
  if (entity.url === null) {
    return slackUnescaped({ text: slackMarkdownWordsOf({ text: label }) });
  }
  const words = label.replaceAll('[', '(').replaceAll(']', ')');
  const url = slackUnescaped({ text: entity.url })
    .replaceAll('(', '%28')
    .replaceAll(')', '%29')
    .replaceAll('*', '%2A');
  return `[${slackUnescaped({ text: slackMarkdownWordsOf({ text: words }) })}](${url})`;
};

const wordsMarkdownOf = ({ text, userNames, channelNames, emoji }: WordsParams): string => {
  const masked = maskSlackParts({
    text,
    userNames,
    channelNames,
    codeOf: ({ code }) => `\`${code}\``,
    entityOf: ({ entity }) => entityMarkdownOf({ entity, emoji }),
  });
  const styled = withSlackEmoji({ text: masked.text, emoji })
    .replace(SLACK_STYLES.bold, `${BOLD}$1${BOLD}`)
    .replace(SLACK_STYLES.strike, `${STRIKE}$1${STRIKE}`)
    .replace(SLACK_STYLES.italic, (_whole: string, words: string) => italicOf({ words }));
  const lines = slackMarkdownLinesOf({ text: slackMarkdownWordsOf({ text: styled }) });
  const marked = slackUnescaped({ text: lines })
    .replaceAll(BOLD, '**')
    .replaceAll(STRIKE, '~~')
    .replaceAll(ITALIC, '_')
    .replaceAll(ITALIC_STAR, '*');
  return masked.restore({ text: marked });
};

export const slackMrkdwnToMarkdown = ({
  text,
  userNames = NONE,
  channelNames = NONE,
  emoji = NONE,
}: Params): string =>
  slackPiecesOf({ text })
    .map((piece) =>
      piece.kind === 'code'
        ? `\`\`\`\n${slackCodeTextOf({ code: piece.text, userNames, channelNames })}\n\`\`\``
        : wordsMarkdownOf({ text: piece.text, userNames, channelNames, emoji }),
    )
    .join('\n');
