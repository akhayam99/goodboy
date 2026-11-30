import { useId, useState } from 'react';
import { Button, FieldError, formatError } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { PromptField } from '../../../shared/components/PromptField';
import { useAppStore } from '../../../store';
import { ASK_COPY } from '../ask/askCopy';
import { allowAskLineOf } from '../copy/allowAskLineOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly canAskRead: boolean;
  readonly words: number;
};

type Answer = {
  readonly question: string;
  readonly text: string;
};

const PROVIDER_LABEL = 'Claude';

export const MeetingAsk = ({ meetingId, canAskRead, words }: Props) => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const errorId = useId();
  const askMeeting = useAppStore((state) => state.askMeeting);
  const setMeetingCanAskRead = useAppStore((state) => state.setMeetingCanAskRead);
  const isReady = question.trim() !== '' && words > 0;

  const ask = async (): Promise<void> => {
    const asked = question.trim();
    setProblem(null);
    setIsAsking(true);
    const result = await askMeeting({ meetingId, question: asked });
    if (result.isOk && result.value.kind === 'stale') {
      return;
    }
    setIsAsking(false);
    if (!result.isOk) {
      setProblem(`${ASK_COPY.failedLabel}: ${formatError(result.error)}`);
      return;
    }
    if (result.value.kind === 'blocked') {
      setProblem(result.value.line);
      return;
    }
    if (result.value.kind === 'answered') {
      setAnswer({ question: asked, text: result.value.answer });
      setQuestion('');
    }
  };

  if (!canAskRead) {
    return (
      <section data-meeting-ask="off" className="flex min-w-0 flex-col items-start gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-body text-muted-foreground">{ASK_COPY.offLine}</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void setMeetingCanAskRead({ meetingId, canAskRead: true, now: Date.now() })
            }
          >
            {ASK_COPY.allowLabel}
          </Button>
        </div>
        <p className="text-meta text-muted-foreground">
          {allowAskLineOf({ words, providerLabel: PROVIDER_LABEL })}
        </p>
      </section>
    );
  }

  return (
    <section
      data-meeting-ask={isAsking ? 'asking' : problem === null ? 'ready' : 'failed'}
      className="flex min-w-0 flex-col gap-2"
    >
      <PromptField
        kind="message"
        label={ASK_COPY.questionLabel}
        placeholder={ASK_COPY.placeholder}
        value={question}
        onChange={setQuestion}
        onSubmit={() => void ask()}
        isSubmitBlocked={!isReady || isAsking}
        minRows={1}
        isInline
        actions={
          <span className="flex items-center gap-2">
            {problem === null ? null : (
              <Button
                size="sm"
                variant="secondary"
                disabled={isAsking || !isReady}
                onClick={() => void ask()}
              >
                {ASK_COPY.retryLabel}
              </Button>
            )}
            <Button
              size="sm"
              isBusy={isAsking}
              busyLabel={ASK_COPY.busyLabel}
              disabled={!isReady}
              onClick={() => void ask()}
            >
              {ASK_COPY.askLabel}
            </Button>
          </span>
        }
      />
      <FieldError id={errorId} error={problem} />
      {answer === null ? null : (
        <div
          aria-label={ASK_COPY.answerLabel}
          role="group"
          className="flex min-w-0 flex-col gap-1 rounded-lg bg-surface px-4 py-3"
        >
          <p className="text-meta text-faint-foreground">{answer.question}</p>
          <p className="whitespace-pre-wrap text-body text-foreground">{answer.text}</p>
        </div>
      )}
    </section>
  );
};
