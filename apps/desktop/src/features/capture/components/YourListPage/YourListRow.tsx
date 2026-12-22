import { useState, type KeyboardEvent } from 'react';
import { Checkbox, ICON_SIZE, Input, useEscapeLayer } from '@goodboy/ui';
import { NotebookText } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureKindWordOf } from '../../captureKindWordOf';
import { isCaptureOverdue } from '../../isCaptureOverdue';
import { reminderWhenOf } from '../../../calendar/reminderWhenOf';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { captureLineObjectKey } from '../../../actions/kinds/captureLineObjectKey';
import { useRenameRequest } from '../../../../shared/hooks/useRenameRequest';

type KeyParams = {
  readonly event: KeyboardEvent<HTMLInputElement>;
};

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly workspaceName: string | null;
};

export const YourListRow = ({ entry, now, workspaceName }: Props) => {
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
  useRenameRequest({
    objectKey: captureLineObjectKey({ entryId: entry.id }),
    anchorKeys: [entry.id],
    onRename: () => setDraft(entry.text),
  });

  const handleKey = ({ event }: KeyParams): void => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void commitEdit();
    }
  };

  return (
    <ObjectMenuTrigger target={{ kind: 'captureLine', ...target }} anchorKey={entry.id}>
      {(menu) => (
        <li
          data-your-list-row={entry.id}
          data-row={entry.id}
          onContextMenu={menu.onContextMenu}
          onKeyDown={menu.onKeyDown}
          className="flex min-h-8 min-w-0 items-center gap-tight rounded-md px-2 py-1 hover:bg-hover"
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
                  ? 'min-w-0 flex-1 truncate text-ui text-faint-foreground line-through'
                  : 'min-w-0 flex-1 truncate text-ui text-foreground'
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
          <ObjectOverflowMenu
            target={{ kind: 'captureLine', ...target }}
            label={`Actions for ${entry.text}`}
            anchorKey={entry.id}
          />
        </li>
      )}
    </ObjectMenuTrigger>
  );
};
