import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../cn';
import { DROP_CHIP_SURFACE } from '../dropChipSurface';
import { DURATION_BASE_MS, DURATION_QUICK_MS } from '../motionTimings';
import { prefersReducedMotion } from '../prefersReducedMotion';
import type { DragPoint } from './createDragPoint';
import { DROP_EASE } from './dropEase';
import type { RowLiftSource } from './rowLiftOf';
import { rowLiftTravelOf } from './rowLiftTravelOf';
import { slotPlaceOf } from './slotPlaceOf';

type Props = {
  readonly source: RowLiftSource;
  readonly point: DragPoint;
  readonly word: string | null;
  readonly isHidden: boolean;
  readonly isOffPlace: boolean;
  readonly isSettling: boolean;
  readonly settleKey: string;
  readonly findSlot: () => HTMLElement | null;
  readonly onSettled: () => void;
};

const LIFTED = 'scale(1.02)';

export const RowLift = ({
  source,
  point,
  word,
  isHidden,
  isOffPlace,
  isSettling,
  settleKey,
  findSlot,
  onSettled,
}: Props) => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const latest = useRef({ findSlot, onSettled });
  latest.current = { findSlot, onSettled };

  useLayoutEffect(() => {
    const card = cardRef.current;
    card?.replaceChildren(source.copy);
    if (card === null || prefersReducedMotion() || typeof card.animate !== 'function') {
      return;
    }
    card.animate([{ transform: 'none' }, { transform: LIFTED }], {
      duration: DURATION_QUICK_MS,
      easing: DROP_EASE,
      fill: 'forwards',
    });
  }, [source]);

  useLayoutEffect(() => {
    if (isSettling) {
      return;
    }
    const follow = (): void => {
      const { x, y } = rowLiftTravelOf({ source, point: point.get() });
      if (frameRef.current !== null) {
        frameRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    };
    follow();
    return point.subscribe({ listener: follow });
  }, [source, point, isSettling]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const card = cardRef.current;
    if (!isSettling || frame === null || card === null) {
      return;
    }
    if (prefersReducedMotion() || typeof frame.animate !== 'function') {
      latest.current.onSettled();
      return;
    }
    const place = slotPlaceOf({ slot: latest.current.findSlot() });
    const timing = { duration: DURATION_BASE_MS, easing: DROP_EASE, fill: 'forwards' } as const;
    const travel =
      place === null
        ? frame.animate([{ opacity: 1 }, { opacity: 0 }], timing)
        : frame.animate(
            [
              { transform: getComputedStyle(frame).transform },
              { transform: `translate3d(${place.x}px, ${place.y}px, 0)` },
            ],
            timing,
          );
    card.animate([{ transform: LIFTED }, { transform: 'none', boxShadow: 'none' }], timing);
    let isCurrent = true;
    travel.addEventListener('finish', () => {
      if (isCurrent) {
        latest.current.onSettled();
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [isSettling, settleKey]);

  return createPortal(
    <div
      ref={frameRef}
      data-row-lift={isHidden ? 'hidden' : 'shown'}
      data-floating-layer=""
      aria-hidden
      inert
      className={cn(
        'pointer-events-none fixed left-0 top-0 z-drag flex w-max items-center gap-tight frame-ink',
        isHidden && 'invisible',
      )}
    >
      <div
        ref={cardRef}
        data-off-place={isOffPlace && !isSettling ? '' : undefined}
        style={{ width: source.rect.width }}
        className="row-lift"
      />
      {word === null || isSettling ? null : (
        <span
          data-row-lift-word=""
          className={cn(DROP_CHIP_SURFACE, 'rounded-lg px-2 py-1 text-meta text-foreground')}
        >
          {word}
        </span>
      )}
    </div>,
    document.body,
  );
};
