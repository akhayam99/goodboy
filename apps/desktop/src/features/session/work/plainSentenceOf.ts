import { answerPartsOf, type AnswerPart } from './answerPartsOf';
import { answerSentencesOf } from './answerSentencesOf';
import { plainStartOf } from './plainStartOf';

type Params = {
  readonly text: string;
};

export const plainSentenceOf = ({ text }: Params): ReadonlyArray<AnswerPart> | null => {
  const sentences = answerSentencesOf({ text });
  const start = plainStartOf({ sentences });
  const found = start === null ? undefined : sentences[start.index];
  return start === null || found === undefined
    ? null
    : answerPartsOf({ text: [...start.opening, found.text].join(' ') });
};
