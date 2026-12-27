import type { OpenQuestionId } from '@goodboy/types';
import { useOpenQuestions } from '../../components/QuestionsTab/useOpenQuestions';

type Params = {
  readonly questionId: OpenQuestionId | null;
};

export const useHasAnswerDraft = ({ questionId }: Params): boolean =>
  useOpenQuestions(
    (state) =>
      questionId !== null && (state.drafts[questionId]?.customAnswer ?? '').trim().length > 0,
  );
