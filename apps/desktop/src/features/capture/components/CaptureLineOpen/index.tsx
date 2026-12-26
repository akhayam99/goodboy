import { useEffect, useRef, useState } from 'react';
import { Button, FOCUS_RING, ScrollFade, cn, useEscapeLayer } from '@goodboy/ui';
import type { ReminderEntry } from '@goodboy/types';
import { reminderWhenOf } from '../../../calendar/reminderWhenOf';
import { isCaptureOverdue } from '../../isCaptureOverdue';
import { CaptureLineEdit } from './CaptureLineEdit';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly isEditingAtStart?: boolean;
  readonly isBounded?: boolean;
  readonly onClose: () => void;
};

export const CaptureLineOpen = ({
  entry,
  now,
  isEditingAtStart = false,
  isBounded = false,
  onClose,
}: Props) => {
  const [isEditing, setIsEditing] = useState(isEditingAtStart);
  const panelRef = useRef<HTMLDivElement>(null);
  const isDone = entry.doneAt !== null;
  const when = isDone ? '' : reminderWhenOf({ reminder: entry, now });

  useEscapeLayer(() => (isEditing ? setIsEditing(false) : onClose()), true);
  useEffect(() => {
    if (!isEditing) {
      panelRef.current?.focus({ preventScroll: true });
    }
  }, [isEditing]);

  const text = (
    <p
      className={cn(
        'min-w-0 text-ui whitespace-pre-wrap wrap-anywhere select-text',
        isDone ? 'text-faint-foreground' : 'text-foreground',
      )}
    >
      {entry.text}
    </p>
  );

  return (
    <div
      ref={panelRef}
      role="group"
      aria-label="The whole line"
      tabIndex={-1}
      data-capture-line-open={entry.id}
      className={cn('flex min-w-0 flex-1 flex-col gap-tight rounded-md', FOCUS_RING)}
    >
      {isEditing ? (
        <CaptureLineEdit
          entry={entry}
          now={now}
          onSaved={() => setIsEditing(false)}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <>
          {isBounded ? (
            <ScrollFade className="max-h-64" isPageScroller={false} fadeSize="h-6">
              {text}
            </ScrollFade>
          ) : (
            text
          )}
          <div className="flex min-w-0 flex-wrap items-center gap-tight">
            {when === '' ? null : (
              <span
                className={cn(
                  'min-w-0 text-meta tabular-nums',
                  isCaptureOverdue({ entry, now }) ? 'text-warning' : 'text-faint-foreground',
                )}
              >
                {when}
              </span>
            )}
            <Button size="xs" variant="quiet" isFlush onClick={() => setIsEditing(true)}>
              Edit
            </Button>
            <Button size="xs" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
