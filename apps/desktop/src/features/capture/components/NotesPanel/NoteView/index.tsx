import { useEffect, useLayoutEffect, useRef } from 'react';
import { Button, PopoverPin, growToContent, keepCaretVisible, useEscapeLayer } from '@goodboy/ui';
import type { ReminderEntry, ReminderId } from '@goodboy/types';
import { captureDayOf } from '../../../captureDayOf';
import { NoteField } from '../NoteField';
import { NoteActions } from './NoteActions';
import { NoteChanged } from './NoteChanged';
import { NoteOrigin } from './NoteOrigin';
import { NoteWaits } from './NoteWaits';
import { useNoteEditor } from './useNoteEditor';

type Props = {
  readonly entryId: ReminderId;
  readonly entry: ReminderEntry | null;
  readonly now: number;
  readonly onBack: () => void;
};

type StampParams = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

const LINE_PX = 72;
const RELATIVE_DAY = /^(?:Today|Yesterday)$/;

const stampOf = ({ entry, now }: StampParams): string => {
  if (entry.doneAt !== null) {
    return `Done ${captureDayOf({ at: entry.doneAt, now })}`.replace(
      / (?:Today|Yesterday)$/,
      (day) => day.toLowerCase(),
    );
  }
  const day = captureDayOf({ at: entry.createdAt, now });
  return `Written ${RELATIVE_DAY.test(day) ? day.toLowerCase() : day}`;
};

export const NoteView = ({ entryId, entry, now, onBack }: Props) => {
  const editor = useNoteEditor({ entryId, entry });
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEscapeLayer(onBack);

  useEffect(() => {
    const field = fieldRef.current;
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(0, 0);
  }, [entryId]);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field !== null) {
      growToContent({ field, minPx: LINE_PX, maxPx: Number.MAX_SAFE_INTEGER });
    }
  }, [editor.full]);

  return (
    <>
      <PopoverPin
        edge="start"
        className="flex items-center justify-between gap-default px-inset pt-default pb-2"
      >
        <Button variant="quiet" size="xs" isFlush onClick={onBack}>
          Back to notes
        </Button>
        {entry === null ? null : (
          <span className="shrink-0 text-meta text-faint-foreground">
            {stampOf({ entry, now })}
          </span>
        )}
      </PopoverPin>
      <div
        data-note-view={entryId}
        className="flex min-w-0 flex-col gap-tight px-inset pt-2 pb-default"
      >
        {editor.status === null || editor.status === 'typing' ? null : (
          <NoteChanged entryId={entryId} status={editor.status} other={entry} />
        )}
        <NoteField
          fieldRef={fieldRef}
          label="Note"
          value={editor.full}
          onType={({ value, field }) => {
            editor.setFull(value);
            if (field !== null) {
              keepCaretVisible({ field });
            }
          }}
          className="w-full overflow-hidden"
        />
        {entry === null ? null : <NoteOrigin entry={entry} />}
      </div>
      {entry === null ? null : (
        <PopoverPin edge="end" className="flex flex-col gap-tight px-inset pt-2 pb-default">
          <NoteWaits entry={entry} now={now} />
          <NoteActions entry={entry} now={now} onSave={editor.save} onLeave={onBack} />
        </PopoverPin>
      )}
    </>
  );
};
