import type { OpenQuestionId } from '@goodboy/types';
import type { PendingAttachment } from '../attachments/pendingAttachment';
import { answerDraftFiles } from './components/QuestionsTab/answerDraftFiles';
import { deriveDraftAnswer, useOpenQuestions } from './components/QuestionsTab/useOpenQuestions';

type Params = {
  readonly questionId: OpenQuestionId;
};

type WriteParams = Params & {
  readonly text: string;
};

type DraftAnswer = Readonly<{
  answer: string;
  ownText: string;
}>;

export const answerDraft = {
  of: ({ questionId }: Params): DraftAnswer => {
    const draft = useOpenQuestions.getState().drafts[questionId];
    return {
      answer: deriveDraftAnswer(draft),
      ownText: draft?.showCustomField === true ? draft.customAnswer.trim() : '',
    };
  },
  filesOf: ({ questionId }: Params): ReadonlyArray<PendingAttachment> =>
    answerDraftFiles.of({ questionId }),
  isStaged: ({ questionId }: Params): boolean =>
    useOpenQuestions.getState().staged.includes(questionId),
  unstage: ({ questionId }: Params): void => useOpenQuestions.getState().unstageAnswer(questionId),
  write: ({ questionId, text }: WriteParams): void =>
    useOpenQuestions.getState().setCustomAnswer(questionId, text),
  drop: ({ questionId }: Params): void => useOpenQuestions.getState().clearDraft(questionId),
  settle: ({ questionId }: Params): void => {
    useOpenQuestions.getState().flashAnswered([questionId]);
    answerDraftFiles.clear({ questionId });
  },
};
