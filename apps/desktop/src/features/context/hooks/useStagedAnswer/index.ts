import type { OpenQuestionId } from '@goodboy/types';
import {
  deriveDraftAnswer,
  useOpenQuestions,
} from '../../components/QuestionsTab/useOpenQuestions';
import { QUESTION_DELEGATE_COPY } from '../../questionDelegate';

type Params = {
  readonly questionId: OpenQuestionId;
};

type StagedAnswer = Readonly<{
  answer: string | null;
  unstage: () => void;
}>;

export const useStagedAnswer = ({ questionId }: Params): StagedAnswer => {
  const isStaged = useOpenQuestions((state) => state.staged.includes(questionId));
  const draft = useOpenQuestions((state) => state.drafts[questionId]);
  const unstageAnswer = useOpenQuestions((state) => state.unstageAnswer);
  const isHandedOff = draft?.answerIntent.kind === 'agent';
  return {
    answer: isStaged
      ? isHandedOff
        ? QUESTION_DELEGATE_COPY.recap
        : deriveDraftAnswer(draft)
      : null,
    unstage: () => unstageAnswer(questionId),
  };
};
