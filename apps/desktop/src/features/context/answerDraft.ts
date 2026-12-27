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

type TakeBackParams = Params & {
  readonly ticks: ReadonlyArray<string>;
};

type DraftAnswer = Readonly<{
  answer: string;
  ownText: string;
  picks: ReadonlyArray<string>;
}>;

export const answerDraft = {
  of: ({ questionId }: Params): DraftAnswer => {
    const draft = useOpenQuestions.getState().drafts[questionId];
    return {
      answer: deriveDraftAnswer(draft),
      ownText: draft?.showCustomField === true ? draft.customAnswer.trim() : '',
      picks: draft?.selectedSuggestions ?? [],
    };
  },
  filesOf: ({ questionId }: Params): ReadonlyArray<PendingAttachment> =>
    answerDraftFiles.of({ questionId }),
  write: ({ questionId, text }: WriteParams): void =>
    useOpenQuestions.getState().setCustomAnswer(questionId, text),
  takeBack: ({ questionId, ticks }: TakeBackParams): void =>
    useOpenQuestions.getState().takeBack({ questionId, ticks }),
  drop: ({ questionId }: Params): void => useOpenQuestions.getState().clearDraft(questionId),
  settle: ({ questionId }: Params): void => {
    useOpenQuestions.getState().flashAnswered([questionId]);
    answerDraftFiles.clear({ questionId });
  },
};
