import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Button, Checkbox, FieldError, ICON_SIZE, Kbd } from '@goodboy/ui';
import { CornerDownLeft, Pencil } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { CAPTURE_EXAMPLES } from '../../captureExamples';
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
    <div data-capture-popover="" className="flex w-115 max-w-full flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <Pencil size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={composer.text}
          onChange={(event) => composer.setText(event.target.value)}
          onKeyDown={(event) => handleKey({ event })}
          placeholder={PLACEHOLDER}
          aria-label={PLACEHOLDER}
          aria-describedby="capture-preview"
          className="min-w-0 flex-1 bg-transparent text-row text-foreground outline-none placeholder:text-faint-foreground"
        />
      </div>
      <FieldError id="capture-error" error={composer.error} />
      <div id="capture-preview">
        <CapturePreview draft={composer.draft} links={composer.links} now={composer.now} />
      </div>
      {composer.text === '' ? (
        <div className="flex flex-wrap gap-2">
          {CAPTURE_EXAMPLES.map((example) => (
            <Button
              key={example}
              size="xs"
              variant="quiet"
              onClick={() => {
                composer.setExample(example);
                inputRef.current?.focus();
              }}
            >
              {example}
            </Button>
          ))}
        </div>
      ) : null}
      {composer.call === null ? null : (
        <Checkbox
          checked={composer.isCallLinked}
          onChange={composer.setCallLinked}
          label={`Link new lines to ${composer.call.title}`}
        />
      )}
      <CaptureRecent workspaceId={workspaceId} />
      <div className="flex items-center gap-2 text-meta text-faint-foreground">
        <Button size="xs" variant="quiet" onClick={onOpenList}>
          Open your list
        </Button>
        <span className="flex-1" />
        <span className="flex items-center gap-1">
          <Kbd look="inline" aria-hidden>
            <CornerDownLeft size={ICON_SIZE.row} aria-hidden />
          </Kbd>
          save
        </span>
        <span className="flex items-center gap-1">
          <Kbd look="inline" aria-hidden>
            Tab
          </Kbd>
          change kind
        </span>
      </div>
    </div>
  );
};
