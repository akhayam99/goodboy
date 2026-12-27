import { stripControlMarkers } from '@goodboy/core/context';
import { answerSentencesOf, type AnswerSentence } from './answerSentencesOf';
import { isPlainSentence } from './isPlainSentence';
import { plainStartOf } from './plainStartOf';
import { plainWordsOf } from './plainWordsOf';
import type { WorkAnswer } from './workTypes';

type Params = {
  readonly text: string;
};

type RunParams = {
  readonly sentences: ReadonlyArray<AnswerSentence>;
  readonly first: AnswerSentence;
  readonly index: number;
};

const LINE_CHARS = 240;

const plainRunOf = ({ sentences, first, index }: RunParams): ReadonlyArray<string> => {
  const run = [first.text];
  for (const { text, paragraph } of sentences.slice(index + 1)) {
    const isNext = paragraph === first.paragraph && isPlainSentence({ text });
    if (!isNext || run.join(' ').length + text.length > LINE_CHARS) {
      break;
    }
    run.push(text);
  }
  return run;
};

export const answerTextOf = ({ text }: Params): WorkAnswer | null => {
  const sentences = answerSentencesOf({ text });
  const start = plainStartOf({ sentences });
  const index = start?.index ?? 0;
  const first = sentences[index];
  if (first === undefined) {
    return null;
  }
  const line = [
    ...(start?.opening ?? []),
    ...(start === null ? [first.text] : plainRunOf({ sentences, first, index })),
  ];
  return {
    line: plainWordsOf({ text: line.join(' ') }),
    written: stripControlMarkers(text).trim(),
  };
};
