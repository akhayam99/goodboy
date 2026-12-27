import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import type { QuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import {
  canSendQuestionAsMessage,
  useSendQuestionAsMessage,
} from '../../../hooks/useSendQuestionAsMessage';
import { QUESTION_DELEGATE_COPY } from '../../../questionDelegate';
import { SEND_AS_MESSAGE_HINT } from '../AnswerSubmitButton';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly delegate: QuestionDelegateControls;
  readonly hasAnswer: boolean;
  readonly onDismiss: () => void;
};

export const QuestionOffers = ({ sessionId, question, delegate, hasAnswer, onDismiss }: Props) => {
  const sendAsMessage = useSendQuestionAsMessage({ sessionId });
  const [isSending, setIsSending] = useState(false);
  const sendMessage = async (): Promise<void> => {
    setIsSending(true);
    await sendAsMessage(question);
    setIsSending(false);
  };
  const { delegateState } = delegate;
  const isBlocked = delegateState === 'blocked';
  const isRetry = delegateState === 'retry';
  return (
    <>
      {hasAnswer && canSendQuestionAsMessage(question) ? (
        <Button
          size="sm"
          variant="quiet"
          isFlush
          title={SEND_AS_MESSAGE_HINT}
          isBusy={isSending}
          onClick={() => void sendMessage()}
        >
          Send as message
        </Button>
      ) : null}
      {isBlocked || isRetry || delegateState === 'available' ? (
        <Button
          size="sm"
          variant="quiet"
          isFlush
          disabled={isBlocked}
          {...(isBlocked && { title: QUESTION_DELEGATE_COPY.blocked })}
          onClick={delegate.onChooseDelegate}
        >
          {isRetry ? QUESTION_DELEGATE_COPY.retry : QUESTION_DELEGATE_COPY.offer}
        </Button>
      ) : null}
      {question.isBlocking ? null : (
        <Button size="sm" variant="quiet" isFlush onClick={onDismiss}>
          Dismiss question
        </Button>
      )}
    </>
  );
};
