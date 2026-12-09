import { cn } from '../cn';
import { Tooltip } from './Tooltip';

export type UsageGaugeTone = 'neutral' | 'warning' | 'danger';

export type UsageGaugeProps = {
  readonly label: string;
  readonly fraction: number | null;
  readonly tone: UsageGaugeTone;
  readonly name: string;
  readonly value: string;
  readonly note?: string | null;
  readonly isStale?: boolean;
  readonly dataKey?: string;
  readonly className?: string;
};

const RING_PX = 16;
const STROKE_PX = 2;
const RADIUS = (RING_PX - STROKE_PX) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const ARC_TONE = {
  neutral: 'stroke-muted-foreground',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
} as const satisfies Record<UsageGaugeTone, string>;

const VALUE_TONE = {
  neutral: 'text-foreground',
  warning: 'text-warning',
  danger: 'text-danger',
} as const satisfies Record<UsageGaugeTone, string>;

export const UsageGauge = ({
  label,
  fraction,
  tone,
  name,
  value,
  note = null,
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
        className={cn('flex shrink-0 items-center gap-1 text-chip', className)}
      >
        <svg
          aria-hidden
          width={RING_PX}
          height={RING_PX}
          viewBox={`0 0 ${RING_PX} ${RING_PX}`}
          className="-rotate-90"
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
        <span className="hidden text-muted-foreground @min-chrome-wide/topbar:inline">{name}</span>
        <span className={cn('tabular-nums', VALUE_TONE[tone])}>{value}</span>
        {note === null ? null : (
          <span className="hidden text-muted-foreground @min-chrome-wide/topbar:inline">
            {note}
          </span>
        )}
      </span>
    </Tooltip>
  );
};
