import { useEffect, useRef } from 'react';
import type { OpenQuestionId } from '@goodboy/types';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { answerDraftFiles } from '../../components/QuestionsTab/answerDraftFiles';

type Params = {
  readonly questionId: OpenQuestionId;
};

export const useAnswerFiles = ({ questionId }: Params) => {
  const files = useAgentFiles({ attach: 'files', note: 'Files go with your answer' });
  const { attachments, setAttachments } = files;
  const restoredFor = useRef<OpenQuestionId | null>(null);
  useEffect(() => {
    if (restoredFor.current !== questionId) {
      restoredFor.current = questionId;
      const saved = answerDraftFiles.of({ questionId });
      if (saved.length > 0 || attachments.length > 0) {
        setAttachments(saved);
        return;
      }
    }
    answerDraftFiles.set({ questionId, attachments });
  }, [questionId, attachments, setAttachments]);
  return files;
};
