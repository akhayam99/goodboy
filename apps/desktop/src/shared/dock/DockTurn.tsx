import { Button, FieldError, SkeletonText, type ButtonIntent } from '@goodboy/ui';
import { useId } from 'react';
import { NAMES } from '../utils/names';
import { DockCheck } from './DockCheck';
import type { DockTurnState } from './dockTypes';

type Props = {
  readonly turn: DockTurnState;
  readonly isReaderShown: boolean;
  readonly readingLabel: string;
  readonly stopIntent: ButtonIntent;
  readonly onRetry: () => void;
  readonly onCheck: () => void;
  readonly onStop: () => void;
};

export const DockTurn = ({
  turn,
  isReaderShown,
  readingLabel,
  stopIntent,
  onRetry,
  onCheck,
  onStop,
}: Props) => {
  const errorId = useId();
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <span className="min-w-0 whitespace-pre-line break-words text-meta text-muted-foreground">
        {turn.question}
      </span>
      {turn.status === 'running' ? <SkeletonText lines={2} label={readingLabel} /> : null}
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
        <DockCheck check={turn.check} stopIntent={stopIntent} onCheck={onCheck} onStop={onStop} />
      )}
    </li>
  );
};
