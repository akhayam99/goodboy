import type { LimitsChip } from '@goodboy/core/providers';
import { Button, cn, StatusDot, Tooltip, TOP_BAR_CONTROL } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { NowTranscribingSegment } from './NowTranscribingSegment';
import { UsageRing } from './UsageRing';

type Props = {
  readonly label: string;
  readonly isOpen: boolean;
  readonly active: number;
  readonly isIdle: boolean;
  readonly transcribingClock: string | null;
  readonly isTranscribing: boolean;
  readonly rings: ReadonlyArray<LimitsChip>;
  readonly nowMs: number;
  readonly onToggle: () => void;
};

const SEGMENT = 'flex items-center gap-1';
const SEGMENT_WORD = 'hidden text-muted-foreground @min-chrome-labels/topbar:inline';

export const NowPill = ({
  label,
  isOpen,
  active,
  isIdle,
  transcribingClock,
  isTranscribing,
  rings,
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
          <span className={SEGMENT_WORD}>running</span>
        </span>
      ) : null}
      {isIdle ? (
        <span data-now-idle="" className={cn(SEGMENT, 'text-muted-foreground')}>
          <StatusDot tone="neutral" size="sm" isRing />
          <span>{NAMES.idle}</span>
        </span>
      ) : null}
      {rings.length === 0 ? null : (
        <span className="flex items-center gap-tight">
          {rings.map((chip) => (
            <UsageRing key={chip.providerId} chip={chip} nowMs={nowMs} />
          ))}
        </span>
      )}
    </Button>
  </Tooltip>
);
