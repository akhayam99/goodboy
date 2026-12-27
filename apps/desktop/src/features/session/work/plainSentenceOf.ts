import { answerSentencesOf } from './answerSentencesOf';
import { plainStartOf } from './plainStartOf';
import { plainWordsOf } from './plainWordsOf';

type Params = {
  readonly text: string;
};

export const plainSentenceOf = ({ text }: Params): string | null => {
  const sentences = answerSentencesOf({ text });
  const start = plainStartOf({ sentences });
  const found = start === null ? undefined : sentences[start.index];
  return start === null || found === undefined
    ? null
    : plainWordsOf({ text: [...start.opening, found.text].join(' ') });
};
