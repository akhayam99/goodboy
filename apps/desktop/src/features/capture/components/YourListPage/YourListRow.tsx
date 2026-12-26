import { useState } from 'react';
import { Checkbox, ICON_SIZE, cn } from '@goodboy/ui';
import { NotebookText } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureKindWordOf } from '../../captureKindWordOf';
import { isCaptureOverdue } from '../../isCaptureOverdue';
import { reminderWhenOf } from '../../../calendar/reminderWhenOf';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { captureLineObjectKey } from '../../../actions/kinds/captureLineObjectKey';
import { CaptureLineOpen } from '../CaptureLineOpen';
import { CaptureLineText } from '../CaptureLineText';
import { useRenameRequest } from '../../../../shared/hooks/useRenameRequest';

type Opened = Readonly<{ isEditing: boolean; turn: number }>;

type OpenParams = {
  readonly isEditing: boolean;
};

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly workspaceName: string | null;
};

export const YourListRow = ({ entry, now, workspaceName }: Props) => {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [turn, setTurn] = useState(0);
  const isDone = entry.doneAt !== null;
  const isOverdue = isCaptureOverdue({ entry, now });
  const when = reminderWhenOf({ reminder: entry, now });
  const target = { workspaceId: entry.workspaceId, entryId: entry.id };

  const open = ({ isEditing }: OpenParams): void => {
    setOpened({ isEditing, turn: turn + 1 });
    setTurn(turn + 1);
  };

  useRenameRequest({
    objectKey: captureLineObjectKey({ entryId: entry.id }),
    anchorKeys: [entry.id],
    onRename: () => open({ isEditing: true }),
  });

  return (
    <ObjectMenuTrigger target={{ kind: 'captureLine', ...target }} anchorKey={entry.id}>
      {(menu) => (
        <li
          data-your-list-row={entry.id}
          data-row={entry.id}
          onContextMenu={menu.onContextMenu}
          onKeyDown={menu.onKeyDown}
          className={cn(
            'flex min-h-8 min-w-0 gap-tight rounded-md px-2 py-1',
            opened === null ? 'items-center' : 'items-start bg-subtle',
          )}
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
          {opened === null ? (
            <CaptureLineText
              text={entry.text}
              isDone={isDone}
              shouldFocus={turn > 0}
              onOpen={() => open({ isEditing: false })}
            />
          ) : (
            <CaptureLineOpen
              key={opened.turn}
              entry={entry}
              now={now}
              isEditingAtStart={opened.isEditing}
              onClose={() => setOpened(null)}
            />
          )}
          {workspaceName === null ? null : (
            <span className="shrink-0 text-meta text-faint-foreground">{workspaceName}</span>
          )}
          {when === '' || isDone || opened !== null ? null : (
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
