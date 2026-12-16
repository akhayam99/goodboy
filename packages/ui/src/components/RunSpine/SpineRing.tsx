import type { CSSProperties } from 'react';
import { cn } from '../../cn';
import { prefersReducedMotion } from '../../prefersReducedMotion';
import { SPINE_RING_PX, SPINE_STROKE_PX } from './spineLayout';
import { SPINE_STATE_DRAWING, type SpineState } from './spineState';

export type SpineRingProps = {
  readonly state: SpineState;
  readonly label?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
};

const CENTER = SPINE_RING_PX / 2;
const RADIUS = CENTER - SPINE_STROKE_PX;
const ARC_SHARE = 0.62;
const DASH_PX = 2.4;
const TURN_SECONDS = 2.4;

export const SpineRing = ({ state, label, className, style }: SpineRingProps) => {
  const drawing = SPINE_STATE_DRAWING[state];
  const Icon = drawing.icon;
  const circumference = 2 * Math.PI * RADIUS;
  const isTurning = drawing.shape === 'arc' && !prefersReducedMotion();
  return (
    <span
      {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
      data-spine-ring={state}
      data-spine-shape={drawing.shape}
      style={{ ...style, width: SPINE_RING_PX, height: SPINE_RING_PX }}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full',
        drawing.shape === 'bare' ? '' : 'bg-background',
        drawing.textClass,
        className,
      )}
    >
      {drawing.shape === 'bare' ? null : (
        <svg
          aria-hidden
          width={SPINE_RING_PX}
          height={SPINE_RING_PX}
          viewBox={`0 0 ${SPINE_RING_PX} ${SPINE_RING_PX}`}
          className="absolute inset-0"
        >
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            strokeWidth={SPINE_STROKE_PX}
            strokeDasharray={drawing.shape === 'dashed' ? `${DASH_PX} ${DASH_PX}` : undefined}
            className={drawing.shape === 'arc' ? 'stroke-border-soft' : drawing.strokeClass}
          />
          {drawing.shape === 'arc' ? (
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              strokeWidth={SPINE_STROKE_PX + 0.2}
              strokeLinecap="round"
              strokeDasharray={`${ARC_SHARE * circumference} ${circumference}`}
              className={drawing.strokeClass}
              data-spine-turning={isTurning ? '' : undefined}
            >
              {isTurning ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from={`0 ${CENTER} ${CENTER}`}
                  to={`360 ${CENTER} ${CENTER}`}
                  dur={`${TURN_SECONDS}s`}
                  repeatCount="indefinite"
                />
              ) : null}
            </circle>
          ) : null}
        </svg>
      )}
      {Icon === null ? null : (
        <Icon size={drawing.iconSize} weight="bold" aria-hidden className="relative" />
      )}
    </span>
  );
};
