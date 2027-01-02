import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import { sentencesOf } from './sentencesOf';

type Params = {
  readonly goal: string;
  readonly ownTexts: ReadonlyArray<string>;
};

type TextParams = {
  readonly text: string;
};

const plainSentencesOf = ({ text }: TextParams): ReadonlyArray<string> =>
  sentencesOf({ text: ownWordsOf({ text }) })
    .map((sentence) =>
      sentence
        .replace(/\s+/g, ' ')
        .replace(/[.!?;:]+$/, '')
        .trim()
        .toLowerCase(),
    )
    .filter((sentence) => sentence !== '');

export const isGoalOwnOf = ({ goal, ownTexts }: Params): boolean => {
  const own = new Set(ownTexts.flatMap((text) => plainSentencesOf({ text })));
  const said = plainSentencesOf({ text: goal });
  return said.length > 0 && said.every((sentence) => own.has(sentence));
};
