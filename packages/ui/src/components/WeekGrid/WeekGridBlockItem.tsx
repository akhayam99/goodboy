import { useRef, type ReactNode } from 'react';
import { cn } from '../../cn';
import { CAL_HOUR_PX } from '../../calendarGeometry';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
import type { PlacedBlock } from './blockLayoutOf';
import type { WeekGridBlock, WeekGridSelectParams } from './types';

type Props = {
  readonly block: WeekGridBlock;
  readonly place: PlacedBlock;
  readonly fromMinute: number;
  readonly isSelected: boolean;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
  readonly marks: ReactNode;
};

const MARKS_CLASSES = 'flex shrink-0 items-center @max-[60px]:hidden';

const HOUR_MINUTES = 60;
const MIN_HEIGHT_PX = 22;
const ONE_LINE_PX = 34;

const BLOCK_CLASSES =
  'h-full w-full min-w-0 gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-left text-chip';

export const WeekGridBlockItem = ({
  block,
  place,
  fromMinute,
  isSelected,
  onSelect,
  marks,
}: Props) => {
  const itemRef = useRef<HTMLLIElement>(null);
  const top = ((block.startMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX;
  const height = Math.max(
    ((block.endMinute - block.startMinute) / HOUR_MINUTES) * CAL_HOUR_PX - 1,
    MIN_HEIGHT_PX,
  );
  const isOneLine = height < ONE_LINE_PX;
  const isQuiet = block.isQuiet === true;
  const look = cn(
    BLOCK_CLASSES,
    isOneLine ? 'items-center' : 'flex-col',
    isQuiet
      ? 'border-border-soft bg-subtle text-faint-foreground'
      : 'border-border-soft text-foreground',
    isSelected && 'border-primary',
    block.isPast === true && 'opacity-60',
  );
  const content = isOneLine ? (
    <>
      <StatusDot tone="neutral" color={block.color} size="sm" />
      <span className="min-w-0 flex-1 truncate">{block.title}</span>
      <span className="shrink-0 tabular-nums text-faint-foreground">{block.timeLabel}</span>
      {marks === null ? null : (
        <span data-week-block-marks="" className={MARKS_CLASSES}>
          {marks}
        </span>
      )}
    </>
  ) : (
    <>
      <span className="flex min-w-0 items-start gap-1">
        <span className="flex h-4 shrink-0 items-center">
          <StatusDot tone="neutral" color={block.color} size="sm" />
        </span>
        <span className="line-clamp-2 min-w-0">{block.title}</span>
      </span>
      <span className="flex min-w-0 items-center justify-between gap-1">
        <span className="truncate tabular-nums text-faint-foreground">{block.timeLabel}</span>
        {marks === null ? null : (
          <span data-week-block-marks="" className={MARKS_CLASSES}>
            {marks}
          </span>
        )}
      </span>
    </>
  );
  const style = {
    top,
    height,
    left: place.left,
    width: place.width,
    zIndex: place.level + 1,
    ...(!isQuiet && {
      backgroundColor: `color-mix(in oklch, ${block.color} 16%, var(--color-background))`,
    }),
  };
  if (onSelect === null) {
    return (
      <li data-week-block={block.key} className="@container absolute rounded-md" style={style}>
        <div aria-label={block.ariaLabel} role="img" className={cn('flex', look)}>
          {content}
        </div>
      </li>
    );
  }
  return (
    <li
      ref={itemRef}
      data-week-block={block.key}
      className="@container absolute rounded-md"
      style={style}
    >
      <SelectableRow
        selected={isSelected}
        ariaLabel={block.ariaLabel}
        ariaCurrent={isSelected ? 'true' : undefined}
        className={cn(look, 'hover:border-border')}
        onClick={() => {
          if (itemRef.current !== null) {
            onSelect({ key: block.key, anchor: itemRef.current });
          }
        }}
      >
        {content}
      </SelectableRow>
    </li>
  );
};
