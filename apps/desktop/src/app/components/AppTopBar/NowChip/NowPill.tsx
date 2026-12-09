import type { LimitsChip } from '@goodboy/core/providers';
import { Button, cn, StatusDot, Tooltip, TOP_BAR_CONTROL } from '@goodboy/ui';
import { NowTranscribingSegment } from './NowTranscribingSegment';
import { ProviderGauge } from './ProviderGauge';

type Props = {
  readonly label: string;
  readonly isOpen: boolean;
  readonly active: number;
  readonly isEmpty: boolean;
  readonly transcribingClock: string | null;
  readonly isTranscribing: boolean;
  readonly gauges: ReadonlyArray<LimitsChip>;
  readonly hiddenGaugeCount: number;
  readonly nowMs: number;
  readonly onToggle: () => void;
};

const SEGMENT = 'flex items-center gap-1';

export const NowPill = ({
  label,
  isOpen,
  active,
  isEmpty,
  transcribingClock,
  isTranscribing,
  gauges,
  hiddenGaugeCount,
  nowMs,
  onToggle,
}: Props) => (
  <Tooltip content={label} isSuppressed={isOpen}>
    <Button
      variant="quiet"
      size="sm"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={isOpen}
      className={cn(
        TOP_BAR_CONTROL.height,
        TOP_BAR_CONTROL.radius,
        'shrink-0 gap-tight px-2 font-normal',
        isOpen && 'bg-muted text-foreground',
      )}
    >
      {transcribingClock === null ? null : (
        <NowTranscribingSegment clock={transcribingClock} isRunning={isTranscribing} />
      )}
      {active > 0 ? (
        <span className={SEGMENT}>
          <StatusDot tone="info" size="sm" />
          <span className="text-chip tabular-nums text-foreground">{active}</span>
          <span className="hidden text-muted-foreground @min-chrome-labels/topbar:inline">
            running
          </span>
        </span>
      ) : null}
      {isEmpty ? <StatusDot tone="neutral" size="sm" isRing /> : null}
      {gauges.map((chip) => (
        <ProviderGauge key={chip.providerId} chip={chip} nowMs={nowMs} />
      ))}
      {hiddenGaugeCount > 0 ? (
        <span className="text-chip tabular-nums text-muted-foreground">{`+${hiddenGaugeCount}`}</span>
      ) : null}
    </Button>
  </Tooltip>
);
