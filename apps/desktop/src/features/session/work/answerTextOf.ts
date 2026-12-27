import { stripControlMarkers } from '@goodboy/core/context';
import { answerPartsOf } from './answerPartsOf';
import { answerSentencesOf, type AnswerSentence } from './answerSentencesOf';
import { isBareSentence } from './isBareSentence';
import { plainStartOf } from './plainStartOf';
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
    const isNext =
      paragraph === first.paragraph && !text.endsWith(':') && !isBareSentence({ text });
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
  const parts = answerPartsOf({ text: line.join(' ') });
  return {
    line: parts.map((part) => part.text).join(''),
    parts,
    written: stripControlMarkers(text).trim(),
  };
};
