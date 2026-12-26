import { useCallback } from 'react';
import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useTakeAnswerBack } from '../useTakeAnswerBack';

type Params = {
  readonly sessionId: SessionId;
};

type OfferParams = {
  readonly questionIds: ReadonlyArray<OpenQuestionId>;
};

export const ANSWER_SENT = 'Answer sent';

export const useOfferAnswerUndo = ({ sessionId }: Params) => {
  const showToast = useShowToast();
  const takeBack = useTakeAnswerBack({ sessionId });
  return useCallback(
    ({ questionIds }: OfferParams) =>
      showToast({
        kind: 'info',
        message: ANSWER_SENT,
        action: { label: 'Undo', onClick: () => takeBack({ questionIds }) },
      }),
    [showToast, takeBack],
  );
};
