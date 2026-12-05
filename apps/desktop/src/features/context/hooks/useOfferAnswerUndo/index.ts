import { useCallback } from 'react';
import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';

type Params = {
  readonly sessionId: SessionId;
};

type OfferParams = {
  readonly questionIds: ReadonlyArray<OpenQuestionId>;
};

export const ANSWER_SENT = 'Answer sent';

export const ANSWER_TOO_LATE = 'The agent already started on your answer';

const UNDO_FAILED = "Couldn't take your answer back";

export const useOfferAnswerUndo = ({ sessionId }: Params) => {
  const showToast = useShowToast();
  const takeAnswerBack = useAppStore((state) => state.takeAnswerBack);
  const reportError = useAppStore((state) => state.reportError);
  return useCallback(
    ({ questionIds }: OfferParams) => {
      const undo = () => {
        takeAnswerBack({ sessionId, questionIds })
          .then((result) => {
            if (result === 'refused') {
              showToast({ kind: 'warning', message: ANSWER_TOO_LATE });
            }
          })
          .catch((error: unknown) => {
            void reportError({ recovery: CHECK_STATE, title: UNDO_FAILED, error, sessionId });
          });
      };
      showToast({ kind: 'info', message: ANSWER_SENT, action: { label: 'Undo', onClick: undo } });
    },
    [reportError, sessionId, showToast, takeAnswerBack],
  );
};
