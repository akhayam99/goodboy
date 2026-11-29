import { useState, type KeyboardEvent } from 'react';
import { Checkbox, ICON_SIZE, Input, OverflowMenu, useEscapeLayer } from '@goodboy/ui';
import { NotebookText } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureKindWordOf } from '../../captureKindWordOf';
import { isCaptureOverdue } from '../../isCaptureOverdue';
import { startSessionFromCapture } from '../../startSessionFromCapture';
import { reminderWhenOf } from '../../../calendar/reminderWhenOf';
import { yourListRowEntriesOf } from './yourListRowEntriesOf';

type KeyParams = {
  readonly event: KeyboardEvent<HTMLInputElement>;
};

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly workspaceName: string | null;
  readonly isCurrentWorkspace: boolean;
};

export const YourListRow = ({ entry, now, workspaceName, isCurrentWorkspace }: Props) => {
  const [draft, setDraft] = useState<string | null>(null);
  const isDone = entry.doneAt !== null;
  const isOverdue = isCaptureOverdue({ entry, now });
  const when = reminderWhenOf({ reminder: entry, now });
  const target = { workspaceId: entry.workspaceId, entryId: entry.id };

  const commitEdit = async (): Promise<void> => {
    if (draft === null) {
      return;
    }
    const result = await useAppStore.getState().editCapture({ ...target, text: draft });
    if (result.isOk) {
      setDraft(null);
    }
  };

  useEscapeLayer(() => setDraft(null), draft !== null);

  const handleKey = ({ event }: KeyParams): void => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void commitEdit();
    }
  };

  return (
    <li
      data-your-list-row={entry.id}
      className="flex min-h-8 min-w-0 items-center gap-3 rounded-md px-2 py-1 hover:bg-hover"
    >
      {entry.kind === 'note' ? (
        <span className="flex size-6 shrink-0 items-center justify-center text-faint-foreground">
          <NotebookText size={ICON_SIZE.row} aria-label={captureKindWordOf({ kind: 'note' })} />
        </span>
      ) : (
        <Checkbox
          checked={isDone}
          ariaLabel={isDone ? `Done: ${entry.text}` : `Mark done: ${entry.text}`}
          disabled={isDone}
          onChange={() => void useAppStore.getState().markCaptureDone(target)}
        />
      )}
      {draft === null ? (
        <span
          className={
            isDone
              ? 'min-w-0 flex-1 truncate text-row text-faint-foreground line-through'
              : 'min-w-0 flex-1 truncate text-row text-foreground'
          }
        >
          {entry.text}
        </span>
      ) : (
        <Input
          autoFocus
          value={draft}
          aria-label={`Edit ${entry.text}`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => handleKey({ event })}
          onBlur={() => setDraft(null)}
          className="min-w-0 flex-1"
        />
      )}
      {workspaceName === null ? null : (
        <span className="shrink-0 text-meta text-faint-foreground">{workspaceName}</span>
      )}
      {when === '' || isDone ? null : (
        <span
          className={
            isOverdue
              ? 'shrink-0 text-meta tabular-nums text-warning'
              : 'shrink-0 text-meta tabular-nums text-faint-foreground'
          }
        >
          {when}
        </span>
      )}
      <OverflowMenu
        label={`Actions for ${entry.text}`}
        entries={yourListRowEntriesOf({
          entry,
          now,
          canStartSession: isCurrentWorkspace && entry.kind !== 'note',
          onSnooze: ({ until }) =>
            void useAppStore.getState().snoozeCapture({ ...target, snoozedUntil: until }),
          onEdit: () => setDraft(entry.text),
          onStartSession: () => startSessionFromCapture({ entry }),
          onDelete: () => void useAppStore.getState().deleteCapture(target),
        })}
      />
    </li>
  );
};
