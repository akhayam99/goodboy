import type { ReactNode } from 'react';
import { cn } from '../cn';
import { prefersReducedMotion } from '../prefersReducedMotion';

export type RingTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export type RingProps = {
  readonly fraction: number | null;
  readonly isIndeterminate?: boolean;
  readonly tone: RingTone;
  readonly size?: number;
  readonly isStale?: boolean;
  readonly children?: ReactNode;
  readonly className?: string;
};

type RingMode = 'indeterminate' | 'determinate' | 'empty';

type ModeParams = {
  readonly shown: number | null;
  readonly isIndeterminate: boolean;
};

const DEFAULT_SIZE_PX = 24;
const STROKE_PX = 2;
const TURN_SECONDS = 3.6;
const INDETERMINATE_SHARE = 0.25;

const ARC_TONE = {
  neutral: 'stroke-muted-foreground',
  info: 'stroke-info',
  success: 'stroke-success',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
} as const satisfies Record<RingTone, string>;

const modeOf = ({ shown, isIndeterminate }: ModeParams): RingMode => {
  if (isIndeterminate) {
    return 'indeterminate';
  }
  return shown === null ? 'empty' : 'determinate';
};

export const Ring = ({
  fraction,
  isIndeterminate = false,
  tone,
  size = DEFAULT_SIZE_PX,
  isStale = false,
  children,
  className,
}: RingProps) => {
  const shown = fraction === null ? null : Math.min(Math.max(fraction, 0), 1);
  const mode = modeOf({ shown, isIndeterminate });
  const center = size / 2;
  const radius = (size - STROKE_PX) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcShare = mode === 'indeterminate' ? INDETERMINATE_SHARE : (shown ?? 0);
  const isTurning = mode === 'indeterminate' && !prefersReducedMotion();
  return (
    <span
      data-ring={mode}
      data-tone={tone}
      style={{ width: size, height: size }}
      className={cn('relative flex shrink-0 items-center justify-center', className)}
    >
      <svg
        aria-hidden
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={STROKE_PX}
          className={mode === 'empty' ? 'stroke-border' : 'stroke-muted'}
        />
        {mode === 'empty' ? null : (
          <circle
            data-ring-arc=""
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            strokeWidth={STROKE_PX}
            strokeLinecap="butt"
            strokeDasharray={`${arcShare * circumference} ${circumference}`}
            className={cn(
              ARC_TONE[tone],
              isStale && 'opacity-50',
              'motion-safe:transition-[stroke-dasharray,stroke] motion-safe:duration-(--duration-base) motion-safe:ease-(--ease-enter)',
            )}
          >
            {isTurning ? (
              <animateTransform
                attributeName="transform"
                type="rotate"
                from={`0 ${center} ${center}`}
                to={`360 ${center} ${center}`}
                dur={`${TURN_SECONDS}s`}
                repeatCount="indefinite"
              />
            ) : null}
          </circle>
        )}
      </svg>
      {children === undefined ? null : (
        <span aria-hidden className="relative flex items-center justify-center">
          {children}
        </span>
      )}
    </span>
  );
};
