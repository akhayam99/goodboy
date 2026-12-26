import { ArrowRight, Undo2 } from '@goodboy/ui/icons';
import { Button, cn, ICON_SIZE, FOCUS_RING } from '@goodboy/ui';
import { ContextProse } from './ContextProse';
import { DecisionNumber } from './DecisionNumber';
import type { ClosedDecisionByline } from './decisionByline';

type Props = {
  readonly number: number;
  readonly isHighlighted: boolean;
  readonly rowRef: (element: HTMLDivElement | null) => void;
  readonly text: string;
  readonly mark: string | null;
  readonly reason: string | null;
  readonly byline: ClosedDecisionByline;
  readonly isLocked: boolean;
  readonly onJump: (number: number) => void;
  readonly onRestore: (() => void) | null;
};

export const ClosedDecisionRow = ({
  number,
  isHighlighted,
  rowRef,
  text,
  mark,
  reason,
  byline,
  isLocked,
  onJump,
  onRestore,
}: Props) => (
  <div
    ref={rowRef}
    data-decision={number}
    className={cn(
      'flex items-start gap-tight rounded-lg px-2 py-2 motion-safe:transition-colors',
      isHighlighted && 'bg-selected',
    )}
  >
    <DecisionNumber number={number} isClosed />
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <ContextProse text={text} isClamped className="text-faint-foreground line-through" />
      <p className="flex flex-wrap items-center gap-1 text-meta text-faint-foreground">
        {mark === null ? null : <span className="text-chip text-primary">{mark}</span>}
        <span>{`${byline.author} · ${byline.verb}`}</span>
        {byline.target === null ? null : (
          <button
            type="button"
            aria-label={`Go to decision ${byline.target}`}
            onClick={() => onJump(byline.target ?? number)}
            className={cn(
              'inline-flex items-center gap-0.5 rounded-sm text-foreground hover:underline',
              FOCUS_RING,
            )}
          >
            <ArrowRight size={ICON_SIZE.mark} aria-hidden />
            {byline.target}
          </button>
        )}
        {byline.closer === null ? null : <span>{`· ${byline.closer}`}</span>}
      </p>
      {reason === null ? null : <p className="text-meta text-faint-foreground">{`"${reason}"`}</p>}
    </div>
    {onRestore === null || isLocked ? null : (
      <Button variant="ghost" size="sm" onClick={onRestore}>
        <Undo2 size={ICON_SIZE.row} aria-hidden />
        Restore
      </Button>
    )}
  </div>
);
