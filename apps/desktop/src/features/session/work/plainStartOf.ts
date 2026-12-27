import type { AnswerSentence } from './answerSentencesOf';
import { isBareSentence } from './isBareSentence';

type Params = {
  readonly sentences: ReadonlyArray<AnswerSentence>;
};

type SentenceParams = {
  readonly sentence: AnswerSentence;
};

export type PlainStart = Readonly<{
  opening: ReadonlyArray<string>;
  index: number;
}>;

const SHORT_WORDS = 2;

const isShort = ({ sentence }: SentenceParams): boolean =>
  sentence.text.split(/\s+/).length <= SHORT_WORDS;

const isFull = ({ sentence }: SentenceParams): boolean =>
  !sentence.text.endsWith(':') &&
  !isShort({ sentence }) &&
  !isBareSentence({ text: sentence.text });

export const plainStartOf = ({ sentences }: Params): PlainStart | null => {
  const prose = sentences.findIndex((sentence) => !sentence.isListed && isFull({ sentence }));
  const index = prose === -1 ? sentences.findIndex((sentence) => isFull({ sentence })) : prose;
  if (index === -1) {
    return null;
  }
  const [first] = sentences;
  const isOpened =
    index > 0 &&
    first !== undefined &&
    isShort({ sentence: first }) &&
    !isBareSentence({ text: first.text });
  return { opening: isOpened ? [first.text] : [], index };
};
