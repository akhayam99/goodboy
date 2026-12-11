import { useEffect, useRef } from 'react';
import { cn } from '../cn';
import { ICON_SIZE } from '../iconSize';
import { DURATION_QUICK_MS } from '../motionTimings';
import type { PaneRect, PaneSide } from '../pane/paneTree';
import { prefersReducedMotion } from '../prefersReducedMotion';
import { dropSlotArrowOf } from './dropSlotArrowOf';
import { dropSlotLabelOf } from './dropSlotLabelOf';

type Props = {
  readonly rect: PaneRect;
  readonly side: PaneSide | null;
};

const ENTRANCE_SCALE = 0.96;
const ENTRANCE_EASING = 'cubic-bezier(0.2, 0, 0, 1)';

export const DropSlot = ({ rect, side }: Props) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (element === null || prefersReducedMotion() || typeof element.animate !== 'function') {
      return;
    }
    element.animate(
      [
        { opacity: 0, transform: `scale(${ENTRANCE_SCALE})` },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: DURATION_QUICK_MS, easing: ENTRANCE_EASING },
    );
  }, []);
  const Arrow = dropSlotArrowOf({ side });
  return (
    <div
      ref={ref}
      data-drop-slot={side ?? 'swap'}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
      className={cn(
        'absolute flex items-center justify-center gap-tight px-3',
        'rounded-frame border border-dashed border-frame-edge bg-background',
        'text-meta text-muted-foreground',
      )}
    >
      <Arrow size={ICON_SIZE.control} aria-hidden />
      <span>{dropSlotLabelOf({ side })}</span>
    </div>
  );
};
