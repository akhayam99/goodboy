import { stripControlMarkers } from '@goodboy/core/context';

type Params = {
  readonly text: string;
};

export type AnswerSentence = Readonly<{
  text: string;
  paragraph: number;
  isListed: boolean;
}>;

const FENCE = /```[\s\S]*?(?:```|$)/g;
const NOT_PROSE = /^(?:#{1,6}\s|\||>|-{3,}$|={3,}$|\*\*[^*]+\*\*:?$)/;
const LIST_ITEM = /^(?:[-*•]|\d{1,3}[.)])\s+/;
const SENTENCE_END = /(?<=[.!?])\s+(?=\S)/;

export const answerSentencesOf = ({ text }: Params): ReadonlyArray<AnswerSentence> => {
  const sentences: Array<AnswerSentence> = [];
  let paragraph = 0;
  for (const raw of stripControlMarkers(text).replace(FENCE, '\n\n').split('\n')) {
    const line = raw.trim();
    if (line === '' || NOT_PROSE.test(line)) {
      paragraph += 1;
      continue;
    }
    const isListed = LIST_ITEM.test(line);
    if (isListed) {
      paragraph += 1;
    }
    for (const part of line.replace(LIST_ITEM, '').split(SENTENCE_END)) {
      sentences.push({ text: part.trim(), paragraph, isListed });
    }
  }
  return sentences.filter((sentence) => sentence.text !== '');
};
