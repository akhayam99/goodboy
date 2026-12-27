import { wordScoreOf } from '../resolve/wordScoreOf';
import { wordSpansOf } from './wordSpansOf';

type Params = {
  readonly text: string;
  readonly said: string;
};

type AlignedSpan = {
  readonly from: number;
  readonly to: number;
  readonly share: number;
};

const SAME_WORD = 0.7;
const MIN_SHARE = 0.6;
const MAX_WORDS = 400;

export const alignedSpanOf = ({ text, said }: Params): AlignedSpan | null => {
  const heard = wordSpansOf({ text: said }).slice(0, MAX_WORDS);
  const wanted = wordSpansOf({ text }).slice(0, MAX_WORDS);
  if (heard.length === 0 || wanted.length === 0) {
    return null;
  }
  const width = wanted.length + 1;
  const best = new Uint16Array((heard.length + 1) * width);
  const isSame = heard.map((spoken) =>
    wanted.map(
      (word) =>
        spoken.word === word.word ||
        wordScoreOf({ spoken: word.word, target: spoken.word }) >= SAME_WORD,
    ),
  );
  for (let row = heard.length - 1; row >= 0; row -= 1) {
    for (let column = wanted.length - 1; column >= 0; column -= 1) {
      const matched =
        isSame[row]?.[column] === true ? 1 + (best[(row + 1) * width + column + 1] ?? 0) : 0;
      best[row * width + column] = Math.max(
        matched,
        best[(row + 1) * width + column] ?? 0,
        best[row * width + column + 1] ?? 0,
      );
    }
  }
  const total = best[0] ?? 0;
  const share = total / wanted.length;
  if (share < MIN_SHARE) {
    return null;
  }
  let row = 0;
  while ((best[(row + 1) * width] ?? 0) === total) {
    row += 1;
  }
  const first = row;
  let last = row;
  let column = 0;
  while (row < heard.length && column < wanted.length) {
    const here = best[row * width + column] ?? 0;
    const after = best[(row + 1) * width + column + 1] ?? 0;
    if (isSame[row]?.[column] === true && here === after + 1) {
      last = row;
      row += 1;
      column += 1;
      continue;
    }
    if ((best[(row + 1) * width + column] ?? 0) === here) {
      row += 1;
      continue;
    }
    column += 1;
  }
  return { from: heard[first]?.from ?? 0, to: heard[last]?.to ?? said.length, share };
};
