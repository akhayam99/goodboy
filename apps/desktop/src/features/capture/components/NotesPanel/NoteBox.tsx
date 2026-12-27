import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Button, FieldError, ICON_SIZE, Kbd, growToContent } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import { NoteField } from './NoteField';
import { NoteMirror } from './NoteMirror';
import type { NoteBoxModel } from './useNoteBox';

type Props = {
  readonly box: NoteBoxModel;
  readonly onLeaveDown: () => boolean;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLTextAreaElement>;
};

type MirrorParams = {
  readonly field: HTMLTextAreaElement;
};

const LABEL = 'Write a note, or find one';
const LINE_PX = 24;
const MAX_PX = 220;

export const NoteBox = ({ box, onLeaveDown }: Props) => {
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const spans = box.draft.spans.map(({ start, end }) => ({
    start: start + box.lineStart,
    end: end + box.lineStart,
  }));
  const syncMirror = ({ field }: MirrorParams): void => {
    const mirror = mirrorRef.current;
    if (mirror !== null) {
      mirror.style.width = `${field.clientWidth}px`;
      mirror.scrollTop = field.scrollTop;
    }
  };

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
      syncMirror({ field });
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
        <div className="relative min-w-0 flex-1">
          <NoteMirror mirrorRef={mirrorRef} text={box.text} spans={spans} />
          <NoteField
            fieldRef={fieldRef}
            fieldId={box.fieldId}
            isBox
            onScroll={(event) => syncMirror({ field: event.currentTarget })}
            label={LABEL}
            rows={1}
            value={box.text}
            onType={({ value }) => box.setText(value)}
            onKeyDown={(event) => handleKey({ event })}
            placeholder={LABEL}
            aria-describedby="note-understood"
            aria-invalid={box.error === null ? undefined : true}
            className="native-scroll relative block w-full placeholder:text-faint-foreground"
          />
        </div>
        {box.text.trim() === '' && !box.isWaiting ? null : (
          <Button size="sm" isBusy={box.isSaving || box.isWaiting} onClick={() => void box.save()}>
            Save
            <Kbd isOnTone>↵</Kbd>
          </Button>
        )}
      </div>
      {box.isWaiting ? (
        <p role="status" className="pl-section text-meta text-muted-foreground">
          Waiting for the last words
        </p>
      ) : null}
      <FieldError id="note-error" error={box.error} className="pl-section" />
    </div>
  );
};
