import { BUSY_ON_EDGE } from '../../busyStyle';
import { cn } from '../../cn';
import { countTextOf } from '../../countTextOf';
import { ICON_SIZE } from '../../iconSize';
import type { IconGlyph } from '../../icons';
import { ON_PLACE_CHIP_CLASSES } from '../../selectedRow';
import { Button } from '../Button';
import { StatusDot } from '../StatusDot';
import { Tooltip } from '../Tooltip';

type Props = {
  readonly id: string;
  readonly icon: IconGlyph;
  readonly count: number;
  readonly label: string;
  readonly tooltip: string;
  readonly tone: 'unread' | 'warning';
  readonly isRunning?: boolean;
  readonly isExpanded: boolean;
  readonly isOnPill?: boolean;
  readonly onSelect: () => void;
};

export const RailCountButton = ({
  id,
  icon: Icon,
  count,
  label,
  tooltip,
  tone,
  isRunning = false,
  isExpanded,
  isOnPill = false,
  onSelect,
}: Props) => (
  <Tooltip content={tooltip} side="right" isSuppressed={isExpanded}>
    <Button
      variant="quiet"
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={isExpanded}
      aria-busy={isRunning ? true : undefined}
      data-shell-rail-item={id}
      onClick={onSelect}
      className="group/count min-w-7 shrink-0 cursor-pointer rounded-md px-1 hover:bg-transparent"
    >
      <span
        data-count-chip={tone}
        className={cn(
          'relative inline-flex h-5 items-center gap-0.5 rounded-md border px-1 text-chip tabular-nums motion-safe:transition-colors',
          isOnPill
            ? ON_PLACE_CHIP_CLASSES
            : 'border-border-soft text-muted-foreground group-hover/count:bg-hover group-hover/count:text-foreground group-aria-expanded/count:bg-hover group-aria-expanded/count:text-foreground',
          isRunning && [BUSY_ON_EDGE, 'cursor-pointer'],
        )}
      >
        {count === 0 ? null : <StatusDot tone={tone} size="sm" />}
        <Icon size={ICON_SIZE.row} aria-hidden />
        {count === 0 ? null : countTextOf({ count })}
      </span>
    </Button>
  </Tooltip>
);
