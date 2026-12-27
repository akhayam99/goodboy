import type { ReactNode } from 'react';
import { Checkbox, ICON_SIZE, InteractiveRow, cn } from '@goodboy/ui';
import { RefreshCw } from '@goodboy/ui/icons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { isCaptureOverdue } from '../../isCaptureOverdue';
import { noteTitleOf } from '../../noteTitleOf';
import { isRepeatAhead } from '../../repeat/isRepeatAhead';
import { repeatWordsOf } from '../../repeat/repeatWordsOf';
import { noteWhenOf } from '../../noteWhenOf';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly title?: ReactNode;
  readonly place?: string | null;
};

export const NoteRow = ({ entry, now, title, place = null }: Props) => {
  const isDone = entry.doneAt !== null;
  const isSkip = isRepeatAhead({ entry, now });
  const words = noteTitleOf({ words: entry });
  const repeat = entry.repeatRule === null ? '' : repeatWordsOf({ value: entry.repeatRule });
  const when = isDone ? 'Done' : noteWhenOf({ entry, now });
  const target = { workspaceId: entry.workspaceId, entryId: entry.id };
  const tick = (): void => {
    const state = useAppStore.getState();
    void (isDone ? state.reopenCapture(target) : state.markCaptureDone(target));
  };
  return (
    <ObjectMenuTrigger target={{ kind: 'captureLine', ...target }} anchorKey={entry.id}>
      {(menu) => (
        <li data-note-line={entry.id} className="h-9 min-w-0">
          <InteractiveRow
            label={[words, place, repeat, when]
              .filter((part) => part !== null && part !== '')
              .join(', ')}
            isSelected={false}
            onOpen={() => useAppStore.getState().openNotes({ entryId: entry.id })}
            dataAttributes={{ 'data-note-row': entry.id }}
            menu={menu}
            frameClassName="h-full"
            className="flex h-full min-w-0 items-center gap-tight px-2"
          >
            <Checkbox
              look="round"
              checked={isDone}
              ariaLabel={`${isDone ? 'Open again' : isSkip ? 'Skip this time' : 'Done'}: ${words}`}
              onChange={tick}
              className="pointer-events-auto"
            />
            <span
              dir="auto"
              data-note-title=""
              className={cn(
                'min-w-0 flex-1 truncate text-ui',
                isDone ? 'text-faint-foreground line-through' : 'text-foreground',
              )}
            >
              {title ?? words}
            </span>
            {place === null ? null : (
              <span className="max-w-32 shrink-0 truncate text-meta text-faint-foreground">
                {place}
              </span>
            )}
            {entry.repeatRule === null || isDone ? null : (
              <RefreshCw
                size={ICON_SIZE.mark}
                aria-label={repeatWordsOf({ value: entry.repeatRule })}
                className="shrink-0 text-faint-foreground"
              />
            )}
            {when === '' ? null : (
              <span
                className={cn(
                  'max-w-48 shrink-0 truncate text-meta tabular-nums',
                  isCaptureOverdue({ entry, now }) ? 'text-warning' : 'text-faint-foreground',
                )}
              >
                {when}
              </span>
            )}
          </InteractiveRow>
        </li>
      )}
    </ObjectMenuTrigger>
  );
};
