import { useEffect, useRef, type KeyboardEvent } from 'react';
import { FieldError, ICON_SIZE, KeyFooter, type KeyFooterHint } from '@goodboy/ui';
import { Pencil } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { CaptureKindControl } from './CaptureKindControl';
import { CapturePreview } from './CapturePreview';
import { CaptureRecent } from './CaptureRecent';
import { useCaptureComposer } from './useCaptureComposer';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onSaved: () => void;
  readonly onOpenList: () => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLInputElement>;
};

const PLACEHOLDER = 'Jot a todo, a note or a reminder';

const HINTS: ReadonlyArray<KeyFooterHint> = [
  { keys: '↵', label: 'Save' },
  { keys: '⇥', label: 'Change kind' },
  { keys: 'esc', label: 'Close' },
];

export const CapturePopover = ({ workspaceId, onSaved, onOpenList }: Props) => {
  const composer = useCaptureComposer({ workspaceId, onSaved });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKey = ({ event }: KeyParams): void => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void composer.save();
      return;
    }
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      composer.cycleKind();
    }
  };

  return (
    <div data-capture-popover="" className="flex w-full flex-col gap-tight px-tight">
      <div className="flex h-14 shrink-0 items-center gap-tight px-default">
        <Pencil size={ICON_SIZE.control} aria-hidden className="shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={composer.text}
          onChange={(event) => composer.setText(event.target.value)}
          onKeyDown={(event) => handleKey({ event })}
          placeholder={PLACEHOLDER}
          aria-label={PLACEHOLDER}
          aria-describedby="capture-preview"
          spellCheck={false}
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-body text-foreground placeholder:text-faint-foreground focus-visible:outline-none!"
        />
        <CaptureKindControl kind={composer.draft.kind} onChange={composer.setKind} />
      </div>
      <CapturePreview
        text={composer.text}
        draft={composer.draft}
        links={composer.links}
        now={composer.now}
        onUnlinkCall={() => composer.setCallLinked(false)}
      />
      <FieldError id="capture-error" error={composer.error} className="px-default" />
      {composer.text.trim() === '' ? (
        <CaptureRecent workspaceId={workspaceId} now={composer.now} onOpenList={onOpenList} />
      ) : null}
      <KeyFooter hints={HINTS} />
    </div>
  );
};
