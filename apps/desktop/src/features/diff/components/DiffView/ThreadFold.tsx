import { Button, cn, FOCUS_RING, ICON_SIZE, ICON_WEIGHT } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { useRef } from 'react';
import { useThreadKeys } from '../../hooks/useThreadKeys';
import { UndoFixButton } from './UndoFixButton';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
  readonly label: string;
  readonly onOpen: (() => void) | null;
  readonly onReopen: (() => void) | null;
};

export const ThreadFold = ({ thread, comments, label, onOpen, onReopen }: Props) => {
  const rootRef = useRef<HTMLElement | null>(null);
  const keys = useThreadKeys({ rootRef });
  const summary = (
    <>
      <Check
        size={ICON_SIZE.mark}
        weight={ICON_WEIGHT.check}
        aria-hidden
        className="shrink-0 text-success"
      />
      <span className="shrink-0 text-muted-foreground">{thread.statusLabel}</span>
      <span className="min-w-0 truncate">{thread.body.split('\n')[0]}</span>
    </>
  );
  return (
    <article
      ref={rootRef}
      onFocus={keys.onFocus}
      onBlur={keys.onBlur}
      aria-label={label}
      data-slot="diff-thread"
      data-thread-id={thread.id}
      tabIndex={-1}
      data-thread-state="resolved"
      data-thread-source={thread.source}
      className={cn(
        'flex min-h-7 min-w-0 flex-wrap items-center gap-tight rounded-sm text-meta text-faint-foreground',
        FOCUS_RING,
      )}
    >
      {onOpen === null ? (
        summary
      ) : (
        <Button
          size="sm"
          variant="quiet"
          aria-expanded={false}
          className="min-w-0"
          onClick={onOpen}
        >
          {summary}
        </Button>
      )}
      <UndoFixButton thread={thread} comments={comments} />
      {onReopen === null ? null : (
        <Button size="xs" variant="ghost" onClick={onReopen}>
          Reopen
        </Button>
      )}
    </article>
  );
};
