import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Tooltip } from './Tooltip';

export type UsageGaugeTone = 'neutral' | 'warning' | 'danger';

export type UsageGaugeProps = {
  readonly label: string;
  readonly fraction: number | null;
  readonly tone: UsageGaugeTone;
  readonly children: ReactNode;
  readonly isStale?: boolean;
  readonly dataKey?: string;
  readonly className?: string;
};

const RING_PX = 24;
const STROKE_PX = 2;
const RADIUS = (RING_PX - STROKE_PX) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const ARC_TONE = {
  neutral: 'stroke-muted-foreground',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
} as const satisfies Record<UsageGaugeTone, string>;

export const UsageGauge = ({
  label,
  fraction,
  tone,
  children,
  isStale = false,
  dataKey,
  className,
}: UsageGaugeProps) => {
  const shown = fraction === null ? null : Math.min(Math.max(fraction, 0), 1);
  return (
    <Tooltip content={label}>
      <span
        role="img"
        aria-label={label}
        data-usage-gauge={dataKey}
        data-usage-ring={shown === null ? 'empty' : 'filled'}
        data-tone={tone}
        className={cn('relative flex size-6 shrink-0 items-center justify-center', className)}
      >
        <svg
          aria-hidden
          width={RING_PX}
          height={RING_PX}
          viewBox={`0 0 ${RING_PX} ${RING_PX}`}
          className="absolute inset-0 -rotate-90"
        >
          <circle
            cx={RING_PX / 2}
            cy={RING_PX / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE_PX}
            className={shown === null ? 'stroke-border' : 'stroke-muted'}
          />
          {shown === null ? null : (
            <circle
              data-usage-arc=""
              cx={RING_PX / 2}
              cy={RING_PX / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE_PX}
              strokeLinecap="butt"
              strokeDasharray={`${shown * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              className={cn(
                ARC_TONE[tone],
                isStale && 'opacity-50',
                'motion-safe:transition-[stroke-dasharray,stroke] motion-safe:duration-(--duration-base) motion-safe:ease-(--ease-enter)',
              )}
            />
          )}
        </svg>
        <span aria-hidden className="relative flex items-center justify-center">
          {children}
        </span>
      </span>
    </Tooltip>
  );
};
