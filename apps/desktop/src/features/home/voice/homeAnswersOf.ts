import { answersShownOf } from '../../context/answersShownOf';
import type { HomeCard } from './homeDeck';

type Params = {
  readonly card: HomeCard | null;
};

export const homeAnswersOf = ({ card }: Params): ReadonlyArray<string> =>
  card === null || card.question === null ? [] : answersShownOf({ question: card.question });
