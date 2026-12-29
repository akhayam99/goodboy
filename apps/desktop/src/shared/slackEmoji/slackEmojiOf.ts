export type SlackEmojiTable = ReadonlyMap<string, string>;

type Params = {
  readonly name: string;
  readonly emoji: SlackEmojiTable;
};

type TonedParams = {
  readonly character: string;
  readonly tone: string;
};

const TONE_MARK = '::skin-tone-';
const TAKES_TONE_PATTERN = /^\p{Emoji_Modifier_Base}$/u;
const HOLDS_PERSON_PATTERN = /\p{Emoji_Modifier_Base}/u;
const PICTURE_FORM = '\uFE0F';

const TONES: ReadonlyMap<string, string> = new Map([
  ['2', '\u{1F3FB}'],
  ['3', '\u{1F3FC}'],
  ['4', '\u{1F3FD}'],
  ['5', '\u{1F3FE}'],
  ['6', '\u{1F3FF}'],
]);

const toned = ({ character, tone }: TonedParams): string => {
  const [first = '', ...others] = [...character];
  const rest = (others[0] === PICTURE_FORM ? others.slice(1) : others).join('');
  if (!TAKES_TONE_PATTERN.test(first) || HOLDS_PERSON_PATTERN.test(rest)) {
    return character;
  }
  return `${first}${tone}${rest}`;
};

export const slackEmojiOf = ({ name, emoji }: Params): string | null => {
  const [base = '', tone = ''] = name.split(TONE_MARK);
  const character = emoji.get(base);
  if (character === undefined) {
    return null;
  }
  const mark = TONES.get(tone);
  return mark === undefined ? character : toned({ character, tone: mark });
};
