import { useState } from 'react';
import { Button, formatError, Input } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { launchKeyOf } from '../../store/slices/resolve/resolveLaunch';
import { AnswerOptionRow } from '../../shared/components/AnswerOptionRow';
import type { ResolveQueueRow } from './buildResolveQueueRows';
import { OUTCOME_ACTION } from './commentOutcomeCopy';
import { useThreadQuestion } from './hooks/useThreadQuestion';
import { ResolverQuestionFrame } from './ResolverQuestionFrame';
import { FIX_RUN_QUESTION_COPY } from './reviewFlowCopy';

type Props = {
  readonly sessionId: SessionId;
  readonly row: ResolveQueueRow;
  readonly isPlain?: boolean;
};

export const ResolverQuestionCard = ({ sessionId, row, isPlain = false }: Props) => {
  const { threadId } = row.thread;
  const answerQuestions = useAppStore((s) => s.answerQuestions);
  const question = row.thread.question ?? null;
  const { open } = useThreadQuestion({ sessionId, threadId, question });
  const options = open?.suggestedAnswers ?? [];
  const recommended = open?.recommendedAnswer ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const [free, setFree] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = row.attempt;
  const isRunning = useAppStore((s) => {
    const kind = attempt === null ? undefined : s.agentTurnState[attempt.agentId]?.kind;
    return kind === 'running' || kind === 'starting';
  });
  const fieldLabel = options.length > 0 ? FIX_RUN_QUESTION_COPY.other : OUTCOME_ACTION.answerField;
  const selected = picked ?? recommended;
  const typed = free.trim();
  const answer = typed !== '' ? typed : (selected ?? '');
  const canSend = answer !== '' && attempt !== null && !isBusy && !isRunning;

  const send = async (): Promise<void> => {
    if (!canSend || attempt === null) {
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await answerQuestions({
        sessionId,
        launchId: launchKeyOf({ attempt }),
        answers: [{ threadId, answer }],
      });
    } catch (caught) {
      setError(formatError(caught));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ResolverQuestionFrame threadId={threadId} question={question} isPlain={isPlain}>
      {options.length > 0 && (
        <div
          role="radiogroup"
          aria-label={FIX_RUN_QUESTION_COPY.options}
          className="flex flex-col gap-2"
        >
          {options.map((option, index) => (
            <AnswerOptionRow
              key={option}
              label={option}
              keyHint={index + 1}
              selected={typed === '' && selected === option}
              recommended={option === recommended}
              onToggle={() => {
                setFree('');
                setPicked(option);
              }}
            />
          ))}
        </div>
      )}
      <Input
        value={free}
        placeholder={fieldLabel}
        aria-label={fieldLabel}
        onChange={(event) => setFree(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void send();
          }
        }}
      />
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button
          size="sm"
          variant="primary"
          isBusy={isBusy}
          disabled={!canSend}
          onClick={() => void send()}
        >
          {FIX_RUN_QUESTION_COPY.continue}
        </Button>
        {isRunning ? (
          <span className="text-meta text-muted-foreground">{FIX_RUN_QUESTION_COPY.isWorking}</span>
        ) : null}
      </div>
      {error !== null && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </ResolverQuestionFrame>
  );
};
