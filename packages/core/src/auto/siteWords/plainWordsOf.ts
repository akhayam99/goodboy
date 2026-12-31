import { ownWordsOf } from '../../ownWordsOf';

type Params = {
  readonly text: string;
};

const FENCE = /^\s*(?:```|~~~)/;

export const plainWordsOf = ({ text }: Params): string => {
  const kept: string[] = [];
  let isInside = false;
  for (const line of ownWordsOf({ text }).split('\n')) {
    if (FENCE.test(line)) {
      isInside = !isInside;
      continue;
    }
    if (!isInside) {
      kept.push(line);
    }
  }
  return kept.join('\n').trim();
};
