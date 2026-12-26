import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { QuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import { DelegateAnswerRow } from '../DelegateAnswerRow';
import { useOpenQuestions } from '../useOpenQuestions';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly delegate: QuestionDelegateControls;
};

export const HandOff = ({ sessionId, question, delegate }: Props) => {
  const spawnQuestionDelegates = useAppStore((state) => state.spawnQuestionDelegates);
  const holdStagedAnswers = useAppStore((state) => state.holdStagedAnswers);
  const clearDraft = useOpenQuestions((state) => state.clearDraft);
  const [isSending, setIsSending] = useState(false);
  const send = async (): Promise<void> => {
    setIsSending(true);
    const outcomes = await spawnQuestionDelegates({
      sessionId,
      requests: [{ question, hints: delegate.delegateHints, ...delegate.delegateRouting }],
    });
    setIsSending(false);
    if (outcomes.some(({ kind }) => kind === 'spawned' || kind === 'already-running')) {
      clearDraft(question.id);
      holdStagedAnswers({ sessionId, question });
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <DelegateAnswerRow
        state={delegate.delegateState}
        hints={delegate.delegateHints}
        routing={delegate.delegateRouting}
        connectedProviders={delegate.connectedProviders}
        onChoose={delegate.onChooseDelegate}
        onCancel={delegate.onCancelDelegate}
        onHints={delegate.onDelegateHints}
        onRouting={delegate.onDelegateRouting}
      />
      <span className="flex">
        <Button size="md" isBusy={isSending} onClick={() => void send()}>
          Send to agent
        </Button>
      </span>
    </div>
  );
};
