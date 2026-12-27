import type { OpenQuestion } from '@goodboy/types';
import { orderSuggestions } from './orderSuggestions';
import { deriveSuggestions } from './components/QuestionsTab/deriveSuggestions';

type Params = {
  readonly question: Pick<OpenQuestion, 'suggestedAnswers' | 'text'>;
  readonly recommended: string;
};

export const suggestionsOf = ({ question, recommended }: Params): ReadonlyArray<string> =>
  orderSuggestions({
    suggestions:
      question.suggestedAnswers.length > 0
        ? question.suggestedAnswers
        : deriveSuggestions(question.text),
    recommendedAnswer: recommended,
  });
