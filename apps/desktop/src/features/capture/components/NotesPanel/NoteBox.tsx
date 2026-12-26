import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Button, FieldError, ICON_SIZE, Kbd, growToContent } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import { NoteField } from './NoteField';
import type { NoteBoxModel } from './useNoteBox';

type Props = {
  readonly box: NoteBoxModel;
  readonly onLeaveDown: () => boolean;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLTextAreaElement>;
};

const LABEL = 'Write a note, or find one';
const LINE_PX = 24;
const MAX_PX = 220;

export const NoteBox = ({ box, onLeaveDown }: Props) => {
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    if (field === null) {
      return;
    }
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }, []);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (field !== null) {
      growToContent({ field, minPx: LINE_PX, maxPx: MAX_PX });
    }
  }, [box.text]);

  const handleKey = ({ event }: KeyParams): void => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!event.repeat) {
        void box.save();
      }
      return;
    }
    const field = event.currentTarget;
    const isAtEnd =
      field.selectionStart === field.value.length && field.selectionEnd === field.value.length;
    if (event.key === 'ArrowDown' && isAtEnd && onLeaveDown()) {
      event.preventDefault();
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-start gap-default">
        <span className="flex h-6 shrink-0 items-center text-muted-foreground">
          <Pencil size={ICON_SIZE.control} aria-hidden />
        </span>
        <NoteField
          fieldRef={fieldRef}
          isBox
          label={LABEL}
          rows={1}
          value={box.text}
          onType={({ value }) => box.setText(value)}
          onKeyDown={(event) => handleKey({ event })}
          placeholder={LABEL}
          aria-describedby="note-understood"
          aria-invalid={box.error === null ? undefined : true}
          className="native-scroll flex-1 placeholder:text-faint-foreground"
        />
        {box.text.trim() === '' ? null : (
          <Button size="sm" isBusy={box.isSaving} onClick={() => void box.save()}>
            Save
            <Kbd isOnTone>↵</Kbd>
          </Button>
        )}
      </div>
      <FieldError id="note-error" error={box.error} className="pl-section" />
    </div>
  );
};
