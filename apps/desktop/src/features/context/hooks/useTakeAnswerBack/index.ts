import { useCallback } from 'react';
import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';

type Params = {
  readonly sessionId: SessionId;
};

type TakeParams = {
  readonly questionIds: ReadonlyArray<OpenQuestionId>;
};

export const ANSWER_TOO_LATE = 'The agent already started on your answer';

const UNDO_FAILED = "Couldn't take your answer back";

export const useTakeAnswerBack = ({ sessionId }: Params) => {
  const showToast = useShowToast();
  const takeAnswerBack = useAppStore((state) => state.takeAnswerBack);
  const reportError = useAppStore((state) => state.reportError);
  return useCallback(
    ({ questionIds }: TakeParams): void => {
      takeAnswerBack({ sessionId, questionIds })
        .then((result) => {
          if (result === 'refused') {
            showToast({ kind: 'warning', message: ANSWER_TOO_LATE });
          }
        })
        .catch((error: unknown) => {
          void reportError({ recovery: CHECK_STATE, title: UNDO_FAILED, error, sessionId });
        });
    },
    [reportError, sessionId, showToast, takeAnswerBack],
  );
};
