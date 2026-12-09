import type { LimitsChip } from '@goodboy/core/providers';
import { cn, ICON_SIZE, Tooltip } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { windowTone } from '../../../../features/providers/limits/windowTone';
import { usageRingLabelOf } from './usageRingLabelOf';

type Props = {
  readonly chip: LimitsChip;
  readonly nowMs: number;
};

const RING_SIZE = 20;
const STROKE = 2;
const RADIUS = (RING_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const TONE_STROKE = {
  danger: 'stroke-danger',
  warning: 'stroke-warning',
  neutral: 'stroke-muted-foreground',
} as const;

export const UsageRing = ({ chip, nowMs }: Props) => {
  const label = usageRingLabelOf({ chip, nowMs });
  const fraction = chip.state === 'out' ? 1 : Math.min(Math.max(chip.usedFraction ?? 0, 0), 1);
  const hasReading = chip.usedFraction !== null || chip.state === 'out';
  const tone =
    chip.state === 'out' || chip.window === null ? 'neutral' : windowTone({ window: chip.window });
  const stroke = chip.state === 'out' ? TONE_STROKE.danger : TONE_STROKE[tone];
  return (
    <Tooltip content={label}>
      <span
        role="img"
        aria-label={label}
        data-now-limit={chip.providerId}
        data-usage-ring={hasReading ? 'filled' : 'empty'}
        className="relative flex shrink-0 items-center justify-center"
        style={{ width: RING_SIZE, height: RING_SIZE }}
      >
        <svg
          aria-hidden
          width={RING_SIZE}
          height={RING_SIZE}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          className="absolute inset-0 -rotate-90"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className={hasReading ? 'stroke-muted' : 'stroke-border'}
          />
          {hasReading ? (
            <circle
              data-usage-arc=""
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="butt"
              strokeDasharray={`${fraction * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              className={cn(stroke, chip.isStale && 'opacity-50')}
            />
          ) : null}
        </svg>
        <ProviderGlyph id={chip.providerId} size={ICON_SIZE.row} />
      </span>
    </Tooltip>
  );
};
