import { useRef, type ReactNode } from 'react';
import { cn } from '../../cn';
import { CAL_BLOCK_MIN_PX, CAL_HOUR_PX } from '../../calendarGeometry';
import { ICON_SIZE } from '../../iconSize';
import { Link } from '../../icons';
import { Button } from '../Button';
import { OptionalTooltip } from '../OptionalTooltip';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
import { blockDensityOf } from './blockDensityOf';
import { blockLookOf } from './blockLookOf';
import { laneBoxOf, type PlacedBlock } from './blockLayoutOf';
import type { WeekGridBlock, WeekGridJoinParams, WeekGridSelectParams } from './types';

type Props = {
  readonly block: WeekGridBlock;
  readonly place: PlacedBlock;
  readonly fromMinute: number;
  readonly isSelected: boolean;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
  readonly onJoin: ((params: WeekGridJoinParams) => void) | null;
  readonly marks: ReactNode;
};

const MARKS_CLASSES = 'flex shrink-0 items-center gap-1 @max-[60px]:hidden';
const DOT_CLASSES = '@max-[72px]:hidden';
const ROW_TIME_CLASSES = 'shrink-0 tabular-nums text-muted-foreground @max-[104px]:hidden';
const STACK_MARKS_CLASSES = 'flex shrink-0 items-center gap-1 @max-[139px]:hidden';
const STACK_RANGE_CLASSES =
  'shrink-0 whitespace-nowrap tabular-nums text-muted-foreground @max-[119px]:hidden';
const STACK_SHORT_CLASSES =
  'shrink-0 whitespace-nowrap tabular-nums text-muted-foreground @min-[120px]:hidden @max-[40px]:hidden';
const WORD_CLASSES = 'shrink-0 @max-[189px]:hidden';
const MARK_CLASSES = 'flex size-4 shrink-0 items-center justify-center @min-[190px]:hidden';
const JOIN_CLASSES = 'absolute bottom-1 right-1 hidden h-5 @min-[176px]:inline-flex';
const MUTED_DOT = 'var(--color-faint-foreground)';

const HOUR_MINUTES = 60;

const BLOCK_CLASSES =
  'h-full w-full min-w-0 gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-left text-chip @max-[72px]:px-1';

export const WeekGridBlockItem = ({
  block,
  place,
  fromMinute,
  isSelected,
  onSelect,
  onJoin,
  marks,
}: Props) => {
  const itemRef = useRef<HTMLLIElement>(null);
  const top = ((block.startMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX;
  const height = Math.max(
    ((block.endMinute - block.startMinute) / HOUR_MINUTES) * CAL_HOUR_PX - 1,
    CAL_BLOCK_MIN_PX,
  );
  const density = blockDensityOf({ heightPx: height });
  const isOneLine = density === 'row';
  const isQuiet = block.isQuiet === true;
  const phase = block.phase ?? 'future';
  const look = blockLookOf({ phase, reply: block.reply ?? 'accepted', color: block.color });
  const stateLabel = block.stateLabel ?? null;
  const isLive = phase === 'live' && block.reply !== 'cancelled' && block.reply !== 'declined';
  const face = cn(
    BLOCK_CLASSES,
    isOneLine ? 'items-center' : 'flex-col',
    isQuiet ? 'border-border-soft bg-subtle text-faint-foreground' : look.className,
    isSelected && 'border-primary',
  );
  const titleClasses = cn(
    'min-w-0 flex-1',
    density === 'tall' ? 'line-clamp-2' : 'truncate',
    look.isStruck && 'line-through decoration-faint-foreground',
  );
  const dotColor = look.isDotMuted ? MUTED_DOT : block.color;
  const dot = (
    <span className={cn('flex shrink-0 items-center', DOT_CLASSES)}>
      <StatusDot tone="neutral" color={dotColor} size="sm" />
    </span>
  );
  const stateMark =
    stateLabel === null ? null : (
      <OptionalTooltip content={stateLabel} anchorClassName="shrink-0">
        <span
          role="img"
          aria-label={stateLabel}
          data-week-block-mark={phase}
          className={cn(
            isOneLine ? 'flex size-4 shrink-0 items-center justify-center' : MARK_CLASSES,
            look.labelClassName,
          )}
        >
          <StatusDot tone="neutral" color="currentColor" size="sm" pulsing={isLive} />
        </span>
      </OptionalTooltip>
    );
  const stateWord =
    stateLabel === null || isOneLine ? null : (
      <span data-week-block-state={phase} className={cn(WORD_CLASSES, look.labelClassName)}>
        {stateLabel}
      </span>
    );
  const trailing =
    block.hasCallLink === true || marks !== null ? (
      <span data-week-block-marks="" className={isOneLine ? MARKS_CLASSES : STACK_MARKS_CLASSES}>
        {block.hasCallLink === true ? (
          <OptionalTooltip content="Call link" anchorClassName="shrink-0">
            <span
              role="img"
              aria-label="Call link"
              data-week-block-call=""
              className="flex size-4 items-center justify-center text-muted-foreground"
            >
              <Link size={ICON_SIZE.row} aria-hidden />
            </span>
          </OptionalTooltip>
        ) : null}
        {marks}
      </span>
    ) : null;
  const content = isOneLine ? (
    <>
      {dot}
      <span className={titleClasses}>{block.title}</span>
      <span className={ROW_TIME_CLASSES}>{block.timeLabel}</span>
      {stateMark}
      {trailing}
    </>
  ) : (
    <>
      <span className="flex min-w-0 items-start gap-1">
        <span className={cn('flex h-4 shrink-0 items-center', DOT_CLASSES)}>
          <StatusDot tone="neutral" color={dotColor} size="sm" />
        </span>
        <span className={titleClasses}>{block.title}</span>
      </span>
      <span className="flex min-w-0 items-center gap-1">
        <span className={STACK_RANGE_CLASSES}>{block.rangeLabel ?? block.timeLabel}</span>
        <span className={STACK_SHORT_CLASSES}>{block.timeLabel}</span>
        {stateWord}
        {stateMark}
        {trailing}
      </span>
    </>
  );
  const box = laneBoxOf({ lane: place.lane, lanes: place.lanes, hasMore: place.hasMore });
  const style = {
    top,
    height,
    left: box.left,
    width: box.width,
    backgroundColor: isQuiet ? undefined : (look.background ?? undefined),
  };
  const join =
    !isOneLine && onJoin !== null && block.isJoinable === true ? (
      <Button
        size="xs"
        variant={phase === 'soon' ? 'primary' : 'secondary'}
        aria-label={`Join ${block.title}`}
        data-week-block-join=""
        className={JOIN_CLASSES}
        onClick={() => onJoin({ key: block.key })}
      >
        Join call
      </Button>
    ) : null;
  if (onSelect === null) {
    return (
      <li data-week-block={block.key} className="@container absolute rounded-md" style={style}>
        <div aria-label={block.ariaLabel} role="img" className={cn('flex', face)}>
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
        className={face}
        onClick={() => {
          if (itemRef.current !== null) {
            onSelect({ key: block.key, anchor: itemRef.current });
          }
        }}
      >
        {content}
      </SelectableRow>
      {join}
    </li>
  );
};
