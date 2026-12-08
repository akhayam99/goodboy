import type { LimitsChip } from '@goodboy/core/providers';
import { Button, cn, StatusDot, Tooltip, TOP_BAR_CONTROL } from '@goodboy/ui';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import { NAMES } from '../../../../shared/utils/names';
import { LimitsBars } from '../LimitsStrip/LimitsBars';
import { NowTranscribingSegment } from './NowTranscribingSegment';

type Props = {
  readonly label: string;
  readonly isOpen: boolean;
  readonly active: number;
  readonly isIdle: boolean;
  readonly transcribingClock: string | null;
  readonly isTranscribing: boolean;
  readonly nearest: LimitsChip | null;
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
  nearest,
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
      {nearest === null ? null : (
        <span data-now-limit={nearest.providerId} className={SEGMENT}>
          <span className={SEGMENT_WORD}>{PROVIDER_LABEL[nearest.providerId]}</span>
          <LimitsBars state={nearest.state} windows={nearest.windows} isStale={nearest.isStale} />
        </span>
      )}
    </Button>
  </Tooltip>
);
