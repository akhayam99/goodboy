import { Button, FieldError, SkeletonText } from '@goodboy/ui';
import { useId } from 'react';
import { NAMES } from '../../../../../shared/utils/names';
import type { MailChatTurn } from '../../../work/mailChatTypes';
import { MailDockCheck } from './MailDockCheck';

type Props = {
  readonly turn: MailChatTurn;
  readonly isReaderShown: boolean;
  readonly onRetry: () => void;
  readonly onCheck: () => void;
  readonly onStop: () => void;
};

export const MailDockTurn = ({ turn, isReaderShown, onRetry, onCheck, onStop }: Props) => {
  const errorId = useId();
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <span className="min-w-0 whitespace-pre-line break-words text-meta text-muted-foreground">
        {turn.question}
      </span>
      {turn.status === 'running' ? <SkeletonText lines={2} label="Reading the mail" /> : null}
      {turn.answer === null ? null : (
        <p className="min-w-0 whitespace-pre-line break-words text-ui text-foreground">
          {turn.answer}
        </p>
      )}
      {turn.readBy === null || !isReaderShown ? null : (
        <span className="text-meta text-faint-foreground">{turn.readBy.label}</span>
      )}
      {turn.status === 'failed' ? (
        <div className="flex min-w-0 items-center justify-between gap-tight">
          <FieldError id={errorId} error={turn.error} />
          <Button variant="ghost" onClick={onRetry}>
            {NAMES.retry}
          </Button>
        </div>
      ) : null}
      {turn.check === null ? null : (
        <MailDockCheck check={turn.check} onCheck={onCheck} onStop={onStop} />
      )}
    </li>
  );
};
