import { Button, cn, StatusDot, Tooltip, TOP_BAR_CONTROL } from '@goodboy/ui';
import { NowTranscribingSegment } from './NowTranscribingSegment';

type Props = {
  readonly label: string;
  readonly isOpen: boolean;
  readonly active: number;
  readonly isEmpty: boolean;
  readonly transcribingClock: string | null;
  readonly isTranscribing: boolean;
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
    </Button>
  </Tooltip>
);
