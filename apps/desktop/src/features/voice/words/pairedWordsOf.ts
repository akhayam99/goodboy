import { soundsAlike } from './soundsAlike';
import type { TextWord } from './textWordsOf';

type Params = {
  readonly heard: ReadonlyArray<TextWord>;
  readonly left: ReadonlyArray<TextWord>;
  readonly language: string;
  readonly canStartLater: boolean;
  readonly canEndEarlier: boolean;
};

export type PairedWord = {
  readonly heard: ReadonlyArray<string>;
  readonly word: TextWord;
};

type FollowParams = Omit<Params, 'canStartLater'> & {
  readonly heardAt: number;
  readonly leftAt: number;
};

const MAX_HEARD = 9;
const SIZES = [3, 2, 1] as const;

const follow = ({ heardAt, leftAt, ...params }: FollowParams): ReadonlyArray<PairedWord> | null => {
  const { heard, left, language, canEndEarlier } = params;
  if (heardAt === heard.length) {
    return leftAt === left.length || canEndEarlier ? [] : null;
  }
  const word = left[leftAt];
  if (word === undefined) {
    return null;
  }
  for (const size of SIZES) {
    const words = heard.slice(heardAt, heardAt + size).map(({ text }) => text);
    const isWhole = words.length === size;
    if (!isWhole || !soundsAlike({ heard: words.join(' '), word: word.text, language })) {
      continue;
    }
    const rest = follow({ ...params, heardAt: heardAt + size, leftAt: leftAt + 1 });
    if (rest !== null) {
      return [{ heard: words, word }, ...rest];
    }
  }
  return null;
};

export const pairedWordsOf = ({
  canStartLater,
  ...params
}: Params): ReadonlyArray<PairedWord> | null => {
  const { heard, left } = params;
  if (heard.length === 0 || heard.length > MAX_HEARD) {
    return null;
  }
  const lastStart = canStartLater ? left.length - 1 : 0;
  for (let leftAt = 0; leftAt <= lastStart; leftAt += 1) {
    const found = follow({ ...params, heardAt: 0, leftAt });
    if (found !== null) {
      return found;
    }
  }
  return null;
};
