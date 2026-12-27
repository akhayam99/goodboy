import type { OpenQuestionId } from '@goodboy/types';
import { useOpenQuestions } from '../../components/QuestionsTab/useOpenQuestions';

type Params = Record<never, never>;

export const useStagedQuestionIds = ({}: Params): ReadonlyArray<OpenQuestionId> =>
  useOpenQuestions((state) => state.staged);
