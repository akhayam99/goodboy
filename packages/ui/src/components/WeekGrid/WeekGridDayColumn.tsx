import { cn } from '../../cn';
import { CAL_HOUR_PX, type CalendarOverlap } from '../../calendarGeometry';
import { blockLayoutOf } from './blockLayoutOf';
import type { ReactNode } from 'react';
import type {
  WeekGridDay,
  WeekGridJoinParams,
  WeekGridLineParams,
  WeekGridMarksParams,
  WeekGridMoreRenderParams,
  WeekGridSelectParams,
} from './types';
import { WeekGridBlockItem } from './WeekGridBlockItem';
import { WeekGridLineItem } from './WeekGridLineItem';
import { WeekGridMoreChip } from './WeekGridMoreChip';

type Props = {
  readonly day: WeekGridDay;
  readonly fromMinute: number;
  readonly headPx: number;
  readonly columnWidth: number;
  readonly lanesMax: number;
  readonly nowMinute: number | null;
  readonly selectedKey: string | null;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
  readonly renderMore: ((params: WeekGridMoreRenderParams) => ReactNode) | null;
  readonly overlap: CalendarOverlap;
  readonly onJoin: ((params: WeekGridJoinParams) => void) | null;
  readonly renderMarks: ((params: WeekGridMarksParams) => ReactNode) | null;
  readonly onSelectLine: ((params: WeekGridLineParams) => void) | null;
};

const HOUR_MINUTES = 60;

const DAY_EDGE = '1px solid color-mix(in oklch, var(--color-border-soft) 35%, transparent)';

const HOUR_LINES = `repeating-linear-gradient(to bottom, color-mix(in oklch, var(--color-border-soft) 42%, transparent) 0, color-mix(in oklch, var(--color-border-soft) 42%, transparent) 1px, transparent 1px, transparent ${CAL_HOUR_PX}px)`;

export const WeekGridDayColumn = ({
  day,
  fromMinute,
  headPx,
  columnWidth,
  lanesMax,
  nowMinute,
  selectedKey,
  onSelect,
  renderMore,
  overlap,
  onJoin,
  renderMarks,
  onSelectLine,
}: Props) => {
  const layout = blockLayoutOf({
    blocks: day.blocks,
    lines: onSelectLine === null ? [] : day.lines,
    columnWidth,
    lanesMax,
    overlap,
  });
  const nowTop =
    nowMinute === null ? null : ((nowMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX;
  return (
    <section
      aria-label={day.label}
      data-week-day={day.key}
      data-today={day.isToday ? '' : undefined}
      className="relative min-w-0"
      style={{
        borderLeft: DAY_EDGE,
        backgroundImage: HOUR_LINES,
        backgroundColor: day.isToday
          ? 'color-mix(in oklch, var(--color-primary) 4.5%, transparent)'
          : day.isWeekend
            ? 'var(--cal-weekend)'
            : undefined,
      }}
    >
      {nowTop === null ? null : (
        <div
          aria-hidden="true"
          data-week-now={day.isToday ? 'today' : 'other'}
          className={cn(
            'pointer-events-none absolute inset-x-0 z-0 h-px bg-primary',
            !day.isToday && 'opacity-30',
          )}
          style={{ top: nowTop }}
        >
          {day.isToday ? (
            <span className="absolute -left-1 top-1/2 size-[7px] -translate-y-1/2 rounded-full bg-primary" />
          ) : null}
        </div>
      )}
      <ul className="absolute inset-0 list-none">
        {day.blocks.map((block) => {
          const place = layout.placed.get(block.key);
          if (place === undefined) {
            return null;
          }
          return (
            <WeekGridBlockItem
              key={block.key}
              block={block}
              place={place}
              fromMinute={fromMinute}
              headPx={headPx}
              isSelected={selectedKey === block.key}
              onSelect={onSelect}
              onJoin={onJoin}
              marks={renderMarks === null ? null : renderMarks({ blockKey: block.key })}
              isNow={
                nowMinute !== null && block.startMinute <= nowMinute && nowMinute < block.endMinute
              }
            />
          );
        })}
        {onSelectLine === null
          ? null
          : layout.lines.map((place) => (
              <WeekGridLineItem
                key={place.line.key}
                place={place}
                fromMinute={fromMinute}
                onSelect={onSelectLine}
              />
            ))}
        {layout.more.map((chip) => (
          <WeekGridMoreChip
            key={chip.key}
            chip={chip}
            dayKey={day.key}
            fromMinute={fromMinute}
            renderMore={renderMore}
          />
        ))}
      </ul>
    </section>
  );
};
