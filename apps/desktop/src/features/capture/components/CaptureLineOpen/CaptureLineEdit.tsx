import { useId, useState, type KeyboardEvent } from 'react';
import { Button, FormActions, Input, Textarea } from '@goodboy/ui';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { isSubmitChord } from '../../../../shared/keyboard/isSubmitChord';
import { reminderWhenOf } from '../../../calendar/reminderWhenOf';
import { captureDateOf } from '../../captureDateOf';
import { CaptureDueNotes } from '../CaptureDueNotes';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const FAILED = "Couldn't save the line. Your text is still here.";

const NO_DATE = 'No date in these words. Try "4 February at 9:30".';

export const CaptureLineEdit = ({ entry, now, onSaved, onCancel }: Props) => {
  const [text, setText] = useState(entry.text);
  const [when, setWhen] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const whenId = useId();
  const noteId = useId();
  const canMove = entry.trigger === 'time' && entry.doneAt === null;
  const hasWhen = canMove && when.trim() !== '';
  const date = hasWhen ? captureDateOf({ text: when, now }) : null;
  const isChanged = text.trim() !== entry.text || date !== null;
  const canSave = isChanged && text.trim() !== '' && (!hasWhen || date !== null) && !isSaving;

  const save = async (): Promise<void> => {
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    setError(null);
    const result = await useAppStore.getState().editCapture({
      workspaceId: entry.workspaceId,
      entryId: entry.id,
      text,
      ...(date !== null && { dueAt: date.dueAt }),
    });
    setIsSaving(false);
    if (!result.isOk) {
      setError(
        result.error instanceof Error && result.error.message !== ''
          ? result.error.message
          : FAILED,
      );
      return;
    }
    onSaved();
  };

  const handleKey = ({ event }: KeyParams): void => {
    const isEnter = event.key === 'Enter' && !event.nativeEvent.isComposing;
    if (isSubmitChord(event.nativeEvent) || (isEnter && event.currentTarget.id === whenId)) {
      event.preventDefault();
      void save();
    }
  };

  return (
    <div data-capture-line-edit="" className="flex min-w-0 flex-col gap-tight">
      <Textarea
        autoFocus
        autoGrow
        minRows={2}
        value={text}
        aria-label="Text of the line"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => handleKey({ event })}
        className="wrap-anywhere"
      />
      {canMove ? (
        <div className="flex min-w-0 flex-col gap-tight">
          <label htmlFor={whenId} className="text-meta text-muted-foreground">
            When: {reminderWhenOf({ reminder: entry, now })}
          </label>
          <Input
            id={whenId}
            value={when}
            placeholder="Move it to, such as 4 February at 9:30"
            aria-describedby={noteId}
            onChange={(event) => setWhen(event.target.value)}
            onKeyDown={(event) => handleKey({ event })}
          />
          <div id={noteId} role="status" className="flex min-w-0 flex-col gap-tight empty:hidden">
            {date === null ? null : (
              <p data-capture-line-date="" className="text-ui text-foreground">
                Moves to {date.words}
              </p>
            )}
            {date === null ? null : (
              <CaptureDueNotes
                dueAt={date.dueAt}
                clockAmbiguity={date.clockAmbiguity}
                isDueMoved={date.isDueMoved}
              />
            )}
            {hasWhen && date === null ? <p className="text-meta text-warning">{NO_DATE}</p> : null}
          </div>
        </div>
      ) : null}
      <FormActions error={error}>
        <Button size="sm" variant="ghost" disabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!canSave}
          isBusy={isSaving}
          busyLabel="Saving"
          onClick={() => void save()}
        >
          Save
        </Button>
      </FormActions>
    </div>
  );
};
