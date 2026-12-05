import { useEffect } from 'react';
import type { OpenQuestionId } from '@goodboy/types';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { answerDraftFiles } from '../../components/QuestionsTab/answerDraftFiles';

type Params = {
  readonly questionId: OpenQuestionId;
};

export const useAnswerFiles = ({ questionId }: Params) => {
  const files = useAgentFiles({ attach: 'files', note: 'Files go with your answer' });
  const { attachments } = files;
  useEffect(() => {
    answerDraftFiles.set({ questionId, attachments });
  }, [questionId, attachments]);
  return files;
};
