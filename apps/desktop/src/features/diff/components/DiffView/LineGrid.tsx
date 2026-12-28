import { useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { cn, FOCUS_RING, useEscapeLayer } from '@goodboy/ui';
import type { DiffCommentSide } from '@goodboy/types';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { gutterSpotOf, type GutterSpot } from '../../lib/gutterSpotOf';
import { gutterStepOf } from '../../lib/gutterStepOf';

export type LineRange = {
  readonly side: DiffCommentSide;
  readonly start: number;
  readonly end: number;
};

type Props = {
  readonly label: string;
  readonly canComment: boolean;
  readonly isSplit: boolean;
  readonly onRange: (range: LineRange | null) => void;
  readonly onComment: (range: LineRange) => void;
  readonly onLeave: () => void;
  readonly children: ReactNode;
};

type NextParams = {
  readonly next: LineRange | null;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLDivElement>;
};

type SpotParams = {
  readonly spot: GutterSpot | null;
};

const lineRangeAt = ({ side, line }: GutterSpot): LineRange => ({ side, start: line, end: line });

export const LineGrid = ({
  label,
  canComment,
  isSplit,
  onRange,
  onComment,
  onLeave,
  children,
}: Props) => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const lastSpot = useRef<string | null>(null);
  const range = useRef<LineRange | null>(null);
  const isPressing = useRef(false);
  const [isOnLine, setIsOnLine] = useState(false);

  const setRange = ({ next }: NextParams): void => {
    range.current = next;
    onRange(next !== null && next.start !== next.end ? next : null);
  };
  const comment = ({ spot }: SpotParams): void => {
    if (spot !== null) {
      onComment(range.current ?? lineRangeAt(spot));
      setRange({ next: null });
    }
  };
  useShortcut(
    'diff.comment',
    () => comment({ spot: gutterSpotOf({ element: document.activeElement }) }),
    isOnLine && canComment,
  );
  useEscapeLayer(() => {
    setRange({ next: null });
    onLeave();
  }, isOnLine);

  const enter = (): void => {
    const grid = gridRef.current;
    const known =
      lastSpot.current === null
        ? null
        : (grid?.querySelector<HTMLElement>(`[data-gutter="${lastSpot.current}"]`) ?? null);
    (
      known ??
      grid?.querySelector<HTMLElement>('[data-gutter^="new:"]') ??
      grid?.querySelector<HTMLElement>('[data-gutter]')
    )?.focus();
  };

  const markPress = (): void => {
    isPressing.current = true;
    window.setTimeout(() => {
      isPressing.current = false;
    }, 0);
  };
  const onFocus = ({ target, currentTarget }: FocusEvent<HTMLDivElement>): void => {
    if (target === currentTarget) {
      if (!isPressing.current) {
        enter();
      }
      return;
    }
    currentTarget.tabIndex = -1;
    const spot = target.getAttribute('data-gutter');
    lastSpot.current = spot ?? lastSpot.current;
    setIsOnLine(spot !== null);
  };
  const onBlur = ({ currentTarget, relatedTarget }: FocusEvent<HTMLDivElement>): void => {
    if (currentTarget.contains(relatedTarget)) {
      return;
    }
    currentTarget.tabIndex = 0;
    setRange({ next: null });
    setIsOnLine(false);
  };

  const onKeyDown = ({ event }: KeyParams): void => {
    const from = event.target instanceof HTMLElement ? event.target : null;
    const spot = gutterSpotOf({ element: from });
    if (from === null || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (from === event.currentTarget && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      enter();
      return;
    }
    if (spot === null) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      comment({ spot });
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    event.preventDefault();
    const target = gutterStepOf({
      from,
      delta: event.key === 'ArrowDown' ? 1 : -1,
      side: event.shiftKey || isSplit ? spot.side : 'new',
      isSideFixed: event.shiftKey,
    });
    const reached = gutterSpotOf({ element: target });
    if (target === null || reached === null) {
      return;
    }
    setRange({
      next: event.shiftKey ? { ...(range.current ?? lineRangeAt(spot)), end: reached.line } : null,
    });
    target.focus();
    target.scrollIntoView?.({ block: 'nearest' });
  };

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={label}
      tabIndex={canComment ? 0 : undefined}
      onMouseDownCapture={markPress}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={(event) => onKeyDown({ event })}
      className={cn('flex flex-col', FOCUS_RING)}
    >
      {children}
    </div>
  );
};
