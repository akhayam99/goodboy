import { homeAnswersOf } from './homeAnswersOf';
import type { HomeCard } from './homeDeck';

type Params = {
  readonly card: HomeCard;
};

type LineParams = {
  readonly line: string;
};

const SENTENCE_END = /[.!?]$/;

const sentenceLineOf = ({ line }: LineParams): string => {
  const text = line.trim();
  return SENTENCE_END.test(text) ? text : `${text}.`;
};

export const homeAloudOf = ({ card }: Params): string =>
  [card.question?.text ?? card.headline, ...homeAnswersOf({ card })]
    .map((line) => sentenceLineOf({ line }))
    .join('\n\n');
