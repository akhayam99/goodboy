import { maskSlackParts } from './maskSlackParts';
import { slackCodeTextOf } from './slackCodeTextOf';
import type { SlackEmojiTable } from '../../../shared/slackEmoji/slackEmojiOf';
import type { SlackEntity } from './slackEntityOf';
import { slackPiecesOf } from './slackPiecesOf';
import { SLACK_STYLES } from './SLACK_STYLES';
import { slackUnescaped } from './slackUnescaped';
import { withSlackEmoji } from './withSlackEmoji';

type Params = {
  readonly text: string;
  readonly userNames?: ReadonlyMap<string, string>;
  readonly channelNames?: ReadonlyMap<string, string>;
  readonly emoji?: SlackEmojiTable;
  readonly maxLength?: number;
};

type WordsParams = Required<Omit<Params, 'maxLength'>>;

type EntityParams = {
  readonly entity: SlackEntity;
  readonly emoji: SlackEmojiTable;
};

type CutParams = {
  readonly text: string;
  readonly max: number;
};

const NONE: ReadonlyMap<string, string> = new Map();
const MAX_LENGTH = 300;
const MAX_LINK_LENGTH = 60;
const LEAD_PATTERN = /^[ \t]*(?:(?:&gt;)+|[•◦▪▫‣⁃])[ \t]*/gm;
const SCHEME_PATTERN = /^https?:[/]{2}/i;
const HALF_CHARACTER_PATTERN = /[\uD800-\uDBFF]$/;

const entityTextOf = ({ entity, emoji }: EntityParams): string => {
  if (entity.text !== entity.url) {
    return withSlackEmoji({ text: slackUnescaped({ text: entity.text }), emoji });
  }
  const address = slackUnescaped({ text: entity.url }).replace(SCHEME_PATTERN, '');
  return address.length > MAX_LINK_LENGTH ? (address.split(/[/?#]/, 1)[0] ?? address) : address;
};

const wordsTextOf = ({ text, userNames, channelNames, emoji }: WordsParams): string => {
  const masked = maskSlackParts({
    text,
    userNames,
    channelNames,
    codeOf: ({ code }) => code,
    entityOf: ({ entity }) => entityTextOf({ entity, emoji }),
  });
  const words = withSlackEmoji({ text: masked.text, emoji })
    .replace(SLACK_STYLES.bold, '$1')
    .replace(SLACK_STYLES.strike, '$1')
    .replace(SLACK_STYLES.italic, '$1')
    .replace(LEAD_PATTERN, '');
  return masked.restore({ text: slackUnescaped({ text: words }) });
};

const cut = ({ text, max }: CutParams): string => {
  if (text.length <= max) {
    return text;
  }
  const head = text.slice(0, max - 1).replace(HALF_CHARACTER_PATTERN, '');
  return `${head.trimEnd()}…`;
};

export const slackPlainTextOf = ({
  text,
  userNames = NONE,
  channelNames = NONE,
  emoji = NONE,
  maxLength = MAX_LENGTH,
}: Params): string => {
  const words = slackPiecesOf({ text })
    .map((piece) =>
      piece.kind === 'code'
        ? slackCodeTextOf({ code: piece.text, userNames, channelNames })
        : wordsTextOf({ text: piece.text, userNames, channelNames, emoji }),
    )
    .join(' ')
    .split(/\s+/)
    .join(' ')
    .trim();
  return cut({ text: words, max: maxLength });
};
