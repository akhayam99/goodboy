import { useEffect, useRef } from 'react';
import { canAnimate } from '@goodboy/ui';
import type { DemoRect } from './director/demoProtocol';

export type CoachOffer = {
  readonly eyebrow: string;
  readonly title: string;
  readonly note: string;
  readonly label: string;
};

export type CoachMark = {
  readonly hintId: string;
  readonly copy: string;
  readonly rect: DemoRect;
  readonly pulse: number;
  readonly isWarning: boolean;
  readonly offer?: CoachOffer;
};

type Props = {
  readonly coach: CoachMark;
  readonly scale: number;
};

const RING_OUTSET = 4;
const ENTER_MS = 120;
const PULSE_MS = 360;

export const DemoCoachMark = ({ coach, scale }: Props) => {
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    if (ring === null || !canAnimate({ element: ring })) {
      return;
    }
    const enter = ring.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: ENTER_MS,
      easing: 'ease-out',
    });
    return () => enter.cancel();
  }, [coach.hintId]);

  useEffect(() => {
    const ring = ringRef.current;
    if (coach.pulse === 0 || ring === null || !canAnimate({ element: ring })) {
      return;
    }
    const blink = ring.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], {
      duration: PULSE_MS,
      easing: 'ease-in-out',
    });
    return () => blink.cancel();
  }, [coach.pulse]);

  return (
    <div data-testid="demo-coach-mark" className="pointer-events-none absolute inset-0 z-20">
      <div
        ref={ringRef}
        aria-hidden
        className="absolute rounded-lg ring-2 ring-primary"
        style={{
          left: coach.rect.x * scale - RING_OUTSET,
          top: coach.rect.y * scale - RING_OUTSET,
          width: coach.rect.width * scale + RING_OUTSET * 2,
          height: coach.rect.height * scale + RING_OUTSET * 2,
        }}
      />
    </div>
  );
};
