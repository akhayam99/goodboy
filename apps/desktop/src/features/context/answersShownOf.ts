import type { OpenQuestion } from '@goodboy/types';
import { suggestionsOf } from './components/QuestionsTab/QuestionCard/suggestionsOf';

type Params = {
  readonly question: OpenQuestion;
};

export const answersShownOf = ({ question }: Params): ReadonlyArray<string> =>
  suggestionsOf({ question, recommended: question.recommendedAnswer?.trim() ?? '' });
