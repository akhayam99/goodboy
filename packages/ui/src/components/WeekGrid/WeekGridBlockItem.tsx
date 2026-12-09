import { useRef, type ReactNode } from 'react';
import { cn } from '../../cn';
import { CAL_BLOCK_MIN_PX, CAL_HOUR_PX } from '../../calendarGeometry';
import { ICON_SIZE } from '../../iconSize';
import { Activity, Link } from '../../icons';
import { Button } from '../Button';
import { OptionalTooltip } from '../OptionalTooltip';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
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
  readonly isNow: boolean;
};

const MARKS_CLASSES = 'flex h-4 shrink-0 items-center gap-1 @max-[60px]:hidden';
const CALL_CLASSES =
  'flex size-4 shrink-0 items-center justify-center text-muted-foreground @max-[88px]:hidden';
const JOIN_CLASSES = 'absolute bottom-1 right-1 hidden h-5 @min-[176px]:inline-flex';

const HOUR_MINUTES = 60;
const JOIN_MIN_HEIGHT_PX = 42;
const COMPACT_MAX_PX = 34;
const TIME_LINE_MIN_PX = 44;
const TWO_LINE_MIN_PX = 60;

const BLOCK_CLASSES =
  'relative h-full w-full min-w-0 overflow-hidden rounded-md py-1 pl-4 pr-2 text-left ring-1 ring-background @max-[72px]:pl-3 @max-[72px]:pr-1';

export const WeekGridBlockItem = ({
  block,
  place,
  fromMinute,
  isSelected,
  onSelect,
  onJoin,
  marks,
  isNow,
}: Props) => {
  const itemRef = useRef<HTMLLIElement>(null);
  const top = ((block.startMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX + place.dropPx;
  const height = Math.max(
    ((block.endMinute - block.startMinute) / HOUR_MINUTES) * CAL_HOUR_PX - 1 - place.dropPx,
    CAL_BLOCK_MIN_PX,
  );
  const isBand = block.isBand === true;
  const isQuiet = block.isQuiet === true || isBand;
  const phase = block.phase ?? 'future';
  const look = blockLookOf({ phase, reply: block.reply ?? 'accepted', color: block.color });
  const stateLabel = block.stateLabel ?? null;
  const isLive = phase === 'live' && block.reply !== 'cancelled' && block.reply !== 'declined';
  const isCompact = height <= COMPACT_MAX_PX;
  const isStacked = place.lanes > 1 || place.hasMore;
  const hasFill = !isCompact || isStacked || isSelected || isNow;
  const face = cn(
    BLOCK_CLASSES,
    isQuiet ? 'text-muted-foreground' : look.className,
    isCompact ? 'flex items-center gap-1 py-0' : 'flex flex-col gap-0',
  );
  const titleClasses = cn(
    'min-w-0 text-block',
    isCompact ? 'truncate' : height >= TWO_LINE_MIN_PX ? 'line-clamp-2' : 'truncate',
    look.isStruck && 'line-through decoration-faint-foreground',
  );
  const isTimeOnOwnLine = !isCompact && height >= TIME_LINE_MIN_PX;
  const timeClasses = cn(
    'shrink-0 text-meta tabular-nums',
    isQuiet ? 'text-faint-foreground' : look.timeClassName,
    look.isStruck && 'line-through',
    isCompact && '@max-[104px]:hidden',
  );
  const isListened = block.isListened === true;
  const barColor =
    isListened && isLive
      ? 'var(--color-danger)'
      : isQuiet
        ? 'var(--color-faint-foreground)'
        : look.barColor;
  const barImage = isListened
    ? 'repeating-linear-gradient(to bottom, transparent 0, transparent 2px, var(--color-background) 2px, var(--color-background) 4px)'
    : undefined;
  const listenedMark = isListened ? (
    <OptionalTooltip content="Heard on this Mac" anchorClassName="shrink-0">
      <span
        role="img"
        aria-label="Heard on this Mac"
        data-week-block-listened=""
        className="flex size-4 shrink-0 items-center justify-center text-muted-foreground"
      >
        <Activity size={ICON_SIZE.row} aria-hidden />
      </span>
    </OptionalTooltip>
  ) : null;
  const isLabelShown = place.hasLabel;
  const stateTail = stateLabel === null || isBand ? '' : `, ${stateLabel}`;
  const tooltip = `${block.title}, ${block.rangeLabel ?? block.timeLabel}${stateTail}`;
  const stateMark =
    stateLabel === null || isBand ? null : (
      <OptionalTooltip content={stateLabel} anchorClassName="shrink-0">
        <span
          role="img"
          aria-label={stateLabel}
          data-week-block-mark={phase}
          className={cn('flex size-4 shrink-0 items-center justify-center', look.labelClassName)}
        >
          <StatusDot tone="neutral" color="currentColor" size="sm" pulsing={isLive} />
        </span>
      </OptionalTooltip>
    );
  const trailing =
    block.hasCallLink === true || marks !== null ? (
      <span data-week-block-marks="" className={MARKS_CLASSES}>
        {block.hasCallLink === true ? (
          <OptionalTooltip content="Call link" anchorClassName="shrink-0">
            <span
              role="img"
              aria-label="Call link"
              data-week-block-call=""
              className={CALL_CLASSES}
            >
              <Link size={ICON_SIZE.row} aria-hidden />
            </span>
          </OptionalTooltip>
        ) : null}
        {marks}
      </span>
    ) : null;
  const bar = (
    <span
      aria-hidden="true"
      data-week-block-bar=""
      className={cn(
        'absolute left-1.5 w-[3px] rounded-full',
        isCompact ? 'inset-y-1' : 'inset-y-1.5',
      )}
      style={{ backgroundColor: barColor, backgroundImage: barImage, opacity: look.barOpacity }}
    />
  );
  const inlineLine = (
    <span
      data-week-block-line=""
      className="flex h-4 min-w-0 flex-1 flex-wrap items-center gap-x-1 overflow-hidden"
    >
      <span className={cn(titleClasses, 'max-w-full')}>{block.title}</span>
      <span className={timeClasses}>{block.timeLabel}</span>
    </span>
  );
  const heading = (
    <span className="flex min-w-0 items-start gap-1">
      {isTimeOnOwnLine ? (
        <span className={cn(titleClasses, 'flex-1')}>{block.title}</span>
      ) : (
        inlineLine
      )}
      {listenedMark}
      {stateMark}
      {trailing}
    </span>
  );
  const content = isLabelShown ? (
    <>
      {bar}
      {isCompact ? (
        <>
          {inlineLine}
          {listenedMark}
          {stateMark}
          {trailing}
        </>
      ) : (
        <>
          {heading}
          {isTimeOnOwnLine ? <span className={timeClasses}>{block.timeLabel}</span> : null}
        </>
      )}
    </>
  ) : null;
  const box = laneBoxOf({
    overlap: place.overlap,
    lane: place.lane,
    lanes: place.lanes,
    hasMore: place.hasMore,
    isNarrow: place.isNarrow,
  });
  const fill = isSelected ? look.selectedBackground : look.background;
  const faceStyle = isQuiet
    ? {
        backgroundColor: 'color-mix(in oklch, var(--color-foreground) 8%, var(--color-background))',
      }
    : {
        backgroundColor: hasFill ? (fill ?? undefined) : 'transparent',
        backgroundImage: look.backgroundImage ?? undefined,
      };
  const style = {
    top,
    height,
    left: box.left,
    width: box.width,
    zIndex: isBand ? undefined : 1 + place.lane,
    ...faceStyle,
  };
  const itemClasses = '@container group/chip absolute rounded-md';
  const join =
    !isBand && height >= JOIN_MIN_HEIGHT_PX && onJoin !== null && block.isJoinable === true ? (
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
      <li
        data-week-block={block.key}
        data-week-band={isBand ? '' : undefined}
        className={itemClasses}
        style={style}
      >
        <OptionalTooltip content={tooltip} anchorClassName="h-full w-full">
          <div aria-label={block.ariaLabel} role="img" className={face}>
            {content}
          </div>
        </OptionalTooltip>
      </li>
    );
  }
  return (
    <li
      ref={itemRef}
      data-week-block={block.key}
      data-week-band={isBand ? '' : undefined}
      className={itemClasses}
      style={style}
    >
      <SelectableRow
        selected={isSelected}
        ariaLabel={block.ariaLabel}
        ariaCurrent={isSelected ? 'true' : undefined}
        title={tooltip}
        className={cn(
          face,
          'bg-transparent! hover:bg-transparent! data-[selected=true]:bg-transparent!',
        )}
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
