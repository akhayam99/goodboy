import { useRef, type ReactNode } from 'react';
import { cn } from '../../cn';
import { CAL_BLOCK_MIN_PX, CAL_HOUR_PX } from '../../calendarGeometry';
import { Button } from '../Button';
import { OptionalTooltip } from '../OptionalTooltip';
import { SelectableRow } from '../SelectableRow';
import { blockLookOf } from './blockLookOf';
import { laneBoxOf, type PlacedBlock } from './blockLayoutOf';
import { WeekGridBlockMarks } from './WeekGridBlockMarks';
import { WeekGridListenedMark } from './WeekGridListenedMark';
import { WeekGridStateMark } from './WeekGridStateMark';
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
  readonly headPx: number;
};

const JOIN_CLASSES = 'absolute bottom-1 right-1 hidden h-5 @min-[176px]:inline-flex';

const HOUR_MINUTES = 60;
const JOIN_MIN_HEIGHT_PX = 42;
const COMPACT_MAX_PX = 34;
const TIME_LINE_MIN_PX = 44;
const TWO_LINE_MIN_PX = 60;
const LABEL_INSET_PX = 4;

const BLOCK_CLASSES =
  'relative h-full w-full min-w-0 overflow-clip rounded-[inherit] py-1 pl-4 pr-2 text-left @max-[72px]:pl-3 @max-[72px]:pr-1';

export const WeekGridBlockItem = ({
  block,
  place,
  fromMinute,
  isSelected,
  onSelect,
  onJoin,
  marks,
  isNow,
  headPx,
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
  const labelPx = Math.min(height, place.clearPx ?? height);
  const isStacked = place.lanes > 1 || place.hasMore;
  const hasFill = !isCompact || isStacked || isSelected || isNow;
  const face = cn(
    BLOCK_CLASSES,
    isQuiet ? 'text-muted-foreground' : look.className,
    isCompact ? 'flex items-center gap-1 py-0' : 'flex flex-col gap-0',
  );
  const titleClasses = cn(
    'min-w-0 text-block',
    isCompact ? 'truncate' : labelPx >= TWO_LINE_MIN_PX ? 'line-clamp-2' : 'truncate',
    look.isStruck && 'line-through decoration-faint-foreground',
  );
  const isTimeOnOwnLine = !isCompact && labelPx >= TIME_LINE_MIN_PX;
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
  const listenedMark = isListened ? <WeekGridListenedMark /> : null;
  const isLabelShown = place.hasLabel;
  const stateTail = stateLabel === null || isBand ? '' : `, ${stateLabel}`;
  const tooltip = `${block.title}, ${block.rangeLabel ?? block.timeLabel}${stateTail}`;
  const stateMark =
    stateLabel === null || isBand ? null : (
      <WeekGridStateMark
        label={stateLabel}
        phase={phase}
        className={look.labelClassName}
        isLive={isLive}
      />
    );
  const trailing =
    block.hasCallLink === true || marks !== null ? (
      <WeekGridBlockMarks hasCallLink={block.hasCallLink === true} marks={marks} />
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
        <span
          data-week-block-label=""
          className="sticky flex min-w-0 flex-col"
          style={{ top: headPx + LABEL_INSET_PX }}
        >
          {heading}
          {isTimeOnOwnLine ? <span className={timeClasses}>{block.timeLabel}</span> : null}
        </span>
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
  const itemClasses = cn(
    '@container group/chip absolute rounded-md',
    hasFill && 'ring-1 ring-background',
    look.hasOutline && !isQuiet && 'outline outline-1 -outline-offset-1 outline-border',
  );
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
