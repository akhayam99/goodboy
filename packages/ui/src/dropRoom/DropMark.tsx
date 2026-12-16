import { useEffect, useRef } from 'react';
import { cn } from '../cn';
import { DURATION_QUICK_MS } from '../motionTimings';
import { prefersReducedMotion } from '../prefersReducedMotion';
import { dropMarkBoxOf } from './dropMarkBoxOf';
import type { DropMarkShape } from './dropMarkShape';

type Props = {
  readonly mark: DropMarkShape;
  readonly isArmed: boolean;
};

const FADE_EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const REPLACE_RADIUS = 'calc(var(--radius-frame) - 4px)';

const classOf = ({ mark, isArmed }: Props): string => {
  if (mark.kind === 'edge') {
    return isArmed ? 'drop-edge-armed' : 'drop-edge';
  }
  if (mark.kind === 'insert') {
    return 'drop-insert';
  }
  return 'drop-landing';
};

export const DropMark = ({ mark, isArmed }: Props) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (element === null || prefersReducedMotion() || typeof element.animate !== 'function') {
      return;
    }
    element.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: DURATION_QUICK_MS,
      easing: FADE_EASING,
    });
  }, []);
  const box = dropMarkBoxOf({ mark, isArmed });
  const wash = mark.kind === 'insert' ? mark.wash : null;
  return (
    <>
      {wash === null ? null : (
        <div
          data-drop-mark="wash"
          style={{ left: wash.x, top: wash.y, width: wash.width, height: wash.height }}
          className="drop-wash absolute"
        />
      )}
      <div
        ref={ref}
        data-drop-mark={mark.kind}
        data-armed={isArmed ? '' : undefined}
        style={{
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          borderRadius: mark.kind === 'replace' ? REPLACE_RADIUS : undefined,
        }}
        className={cn('absolute', classOf({ mark, isArmed }))}
      />
    </>
  );
};
