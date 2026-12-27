import { useRef, useState, type ReactNode } from 'react';
import { History, Pencil, Trash2, Undo2 } from '@goodboy/ui/icons';
import { Button, Chip, cn, ICON_SIZE, FOCUS_RING } from '@goodboy/ui';
import { useFreshLanding } from '../../../chat/reveal/useFreshLanding';
import { BlockEditor } from '../../../../shared/components/BlockEditor';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { ContextProse } from './ContextProse';

type Props = {
  readonly number: number;
  readonly text: string;
  readonly liveKey: string | null;
  readonly why: string | null;
  readonly byline: string;
  readonly detail: string;
  readonly mark: string | null;
  readonly cutLine?: ReactNode;
  readonly isLeftOut: boolean;
  readonly previousText: string | null;
  readonly isLocked: boolean;
  readonly isHighlighted: boolean;
  readonly isOpen: boolean;
  readonly isRemoved: boolean;
  readonly rowRef: (element: HTMLDivElement | null) => void;
  readonly onToggleOpen: () => void;
  readonly onReword: (text: string) => void;
  readonly onOpenVersions: (() => void) | null;
  readonly onRemove: () => void;
  readonly onUndoRemove: () => void;
};

const ROW =
  'relative -left-2 flex w-[calc(100%+16px)] min-w-0 items-start gap-default rounded-lg px-2 py-1';

export const DecisionRowItem = ({
  number,
  text,
  liveKey,
  why,
  byline,
  detail,
  mark,
  cutLine,
  isLeftOut,
  previousText,
  isLocked,
  isHighlighted,
  isOpen,
  isRemoved,
  rowRef,
  onToggleOpen,
  onReword,
  onOpenVersions,
  onRemove,
  onUndoRemove,
}: Props) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const firstText = useRef(text);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const isSwapped = text !== firstText.current;
  const label = `decision ${number}`;
  const landing = useFreshLanding({ liveKey, text });

  const commit = () => {
    setIsEditing(false);
    if (draft.trim() === '' || draft === text) {
      return;
    }
    onReword(draft);
  };

  if (isEditing) {
    return (
      <BlockEditor
        value={draft}
        label={`Edit ${label}`}
        minRows={2}
        onChange={setDraft}
        onCommit={commit}
        onCancel={() => {
          setDraft(text);
          setIsEditing(false);
        }}
      />
    );
  }

  if (isRemoved) {
    return (
      <div ref={rowRef} data-decision={number} className={ROW}>
        <ContextProse
          text={text}
          isClamped
          className="min-w-0 flex-1 text-faint-foreground line-through"
        />
        <div className="flex shrink-0 items-center gap-tight">
          <Chip tone="neutral" kind="state" label="Withdrawn" />
          {isLocked ? null : (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Undo withdraw of ${label}`}
              onClick={onUndoRemove}
            >
              <Undo2 size={ICON_SIZE.row} aria-hidden />
              Undo
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col">
      {cutLine ?? null}
      <div
        key={landing.fadeKey}
        {...landing.fade}
        ref={rowRef}
        data-decision={number}
        className={cn(
          ROW,
          'motion-safe:transition-colors',
          isHighlighted ? 'bg-selected' : 'hover:bg-hover',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-tight">
          <div
            key={text}
            data-swapped={isSwapped ? 'true' : undefined}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest('a') !== null) {
                return;
              }
              onToggleOpen();
              toggleRef.current?.focus();
            }}
            className={cn(
              'cursor-pointer',
              isLeftOut ? 'text-muted-foreground' : 'text-foreground',
              isSwapped && 'motion-safe:animate-text-swap',
            )}
          >
            <ContextProse text={text} isClamped={!isOpen} />
          </div>
          {isOpen ? (
            <>
              {why === null ? null : (
                <div data-decision-why={number} className="text-muted-foreground">
                  <ContextProse text={why} />
                </div>
              )}
              {previousText === null ? null : (
                <p className="text-meta text-faint-foreground line-through">{previousText}</p>
              )}
              <p className="text-meta text-faint-foreground">{detail}</p>
              {isLocked ? null : (
                <div className="flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Edit ${label}`}
                    onClick={() => {
                      setDraft(text);
                      setIsEditing(true);
                    }}
                  >
                    <Pencil size={ICON_SIZE.row} aria-hidden />
                    Edit
                  </Button>
                  {onOpenVersions === null ? null : (
                    <Button variant="ghost" size="sm" onClick={onOpenVersions}>
                      <History size={ICON_SIZE.row} aria-hidden />
                      Versions
                    </Button>
                  )}
                  <Button
                    intent={actionIntentOf({ verb: 'remove' })}
                    variant="ghost"
                    size="sm"
                    aria-label={`Withdraw ${label}`}
                    onClick={onRemove}
                  >
                    <Trash2 size={ICON_SIZE.row} aria-hidden />
                    Withdraw
                  </Button>
                </div>
              )}
            </>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-tight text-meta text-faint-foreground">
          {mark === null ? null : (
            <span data-decision-mark="" className="text-chip text-primary">
              {mark}
            </span>
          )}
          <span className="max-w-44 truncate">{byline}</span>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={isOpen}
            onClick={onToggleOpen}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && isOpen) {
                event.stopPropagation();
                onToggleOpen();
              }
            }}
            className={cn('sr-only rounded-sm focus-visible:not-sr-only', FOCUS_RING)}
          >
            {isOpen ? `Close ${label}` : `Open ${label}`}
          </button>
        </div>
      </div>
    </div>
  );
};
