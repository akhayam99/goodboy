import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { PromptField } from '../../../../shared/components/PromptField';

type Props = {
  readonly sessionId: SessionId;
  readonly questionId: OpenQuestionId;
};

type Phase = 'idle' | 'writing' | 'sending' | 'sent';

const ANSWER_DIFFERENTLY_COPY = {
  open: 'Answer differently',
  hint: 'Your answer goes as the next turn.',
  label: 'Your answer',
  send: 'Send answer',
  sending: 'Sending',
  cancel: 'Cancel',
  sent: 'Your answer went as the next turn.',
} as const;

export const AnswerDifferently = ({ sessionId, questionId }: Props) => {
  const answerDifferently = useAppStore((state) => state.answerDifferently);
  const [phase, setPhase] = useState<Phase>('idle');
  const [text, setText] = useState('');

  const send = async () => {
    setPhase('sending');
    const result = await answerDifferently({ sessionId, questionId, text });
    setPhase(result === 'sent' ? 'sent' : 'writing');
  };

  if (phase === 'sent') {
    return <p className="text-meta text-muted-foreground">{ANSWER_DIFFERENTLY_COPY.sent}</p>;
  }

  if (phase === 'idle') {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setPhase('writing')}>
          {ANSWER_DIFFERENTLY_COPY.open}
        </Button>
        <span className="text-meta text-muted-foreground">{ANSWER_DIFFERENTLY_COPY.hint}</span>
      </div>
    );
  }

  const isSending = phase === 'sending';
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <PromptField
        kind="message"
        label={ANSWER_DIFFERENTLY_COPY.label}
        value={text}
        onChange={setText}
        onSubmit={() => void send()}
        isSubmitBlocked={isSending || text.trim() === ''}
        autoFocus
        placeholder={ANSWER_DIFFERENTLY_COPY.hint}
        minRows={1}
        maxRows={4}
        textClassName="text-meta"
      />
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          isBusy={isSending}
          busyLabel={ANSWER_DIFFERENTLY_COPY.sending}
          disabled={text.trim() === ''}
          onClick={() => void send()}
        >
          {ANSWER_DIFFERENTLY_COPY.send}
        </Button>
        <Button variant="ghost" size="sm" disabled={isSending} onClick={() => setPhase('idle')}>
          {ANSWER_DIFFERENTLY_COPY.cancel}
        </Button>
      </div>
    </div>
  );
};
