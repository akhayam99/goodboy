import type { PointerEvent } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, FOCUS_RING } from '@goodboy/ui';
import type { DiffCommentSide } from '@goodboy/types';

type Props = {
  readonly className?: string;
  readonly side: DiffCommentSide;
  readonly lineNumber: number | null;
  readonly canComment: boolean;
  readonly showPlus: boolean;
  readonly isSelected: boolean;
  readonly onPress: (side: DiffCommentSide, lineNumber: number, extend: boolean) => void;
  readonly onHover: (side: DiffCommentSide, lineNumber: number) => void;
  readonly onActivate: (side: DiffCommentSide, lineNumber: number) => void;
};

export const LineGutter = ({
  className,
  side,
  lineNumber,
  canComment,
  showPlus,
  isSelected,
  onPress,
  onHover,
  onActivate,
}: Props) => {
  const base =
    'relative select-none px-2 text-right font-mono text-meta tabular-nums leading-5 text-faint-foreground';
  if (lineNumber === null || !canComment) {
    return (
      <div
        role="gridcell"
        data-find-skip=""
        data-line={lineNumber === null ? undefined : `${side}:${lineNumber}`}
        className={cn(base, className)}
      >
        {lineNumber ?? ''}
      </div>
    );
  }
  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    onPress(side, lineNumber, event.shiftKey);
  };
  return (
    <div
      role="gridcell"
      data-find-skip=""
      data-line={`${side}:${lineNumber}`}
      className={cn('relative', className)}
    >
      <button
        type="button"
        aria-label={`Comment on ${side} line ${lineNumber}`}
        data-gutter={`${side}:${lineNumber}`}
        onPointerDown={handlePointerDown}
        onPointerEnter={() => onHover(side, lineNumber)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') {
            return;
          }
          event.preventDefault();
          onActivate(side, lineNumber);
        }}
        className={cn(
          base,
          'block h-full w-full cursor-pointer transition-colors hover:text-foreground',
          FOCUS_RING,
          'focus-visible:ring-inset',
          isSelected && 'text-primary',
        )}
      >
        {showPlus ? (
          <span
            aria-hidden
            className="absolute left-1 top-0.5 hidden size-4 items-center justify-center rounded-sm bg-primary-solid text-on-primary group-hover/line:flex"
          >
            <Plus size={ICON_SIZE.mark} weight="bold" />
          </span>
        ) : null}
        {lineNumber}
      </button>
    </div>
  );
};
