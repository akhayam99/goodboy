import { cn } from '../../cn';
import { CAL_HOUR_PX } from '../../calendarGeometry';
import { blockLayoutOf } from './blockLayoutOf';
import type { WeekGridDay, WeekGridMoreParams, WeekGridSelectParams } from './types';
import { WeekGridBlockItem } from './WeekGridBlockItem';
import { WeekGridMoreChip } from './WeekGridMoreChip';

type Props = {
  readonly day: WeekGridDay;
  readonly hours: ReadonlyArray<number>;
  readonly fromMinute: number;
  readonly columnWidth: number;
  readonly lanesMax: number;
  readonly nowMinute: number | null;
  readonly selectedKey: string | null;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
  readonly onMore: ((params: WeekGridMoreParams) => void) | null;
};

const HOUR_MINUTES = 60;

export const WeekGridDayColumn = ({
  day,
  hours,
  fromMinute,
  columnWidth,
  lanesMax,
  nowMinute,
  selectedKey,
  onSelect,
  onMore,
}: Props) => {
  const layout = blockLayoutOf({ blocks: day.blocks, columnWidth, lanesMax });
  const nowTop =
    nowMinute === null ? null : ((nowMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX;
  return (
    <section
      aria-label={day.label}
      data-week-day={day.key}
      data-today={day.isToday ? '' : undefined}
      className={cn(
        'relative min-w-0 border-l border-border-soft',
        day.isWeekend && 'bg-subtle',
        day.isToday && 'bg-primary-subtle/30',
      )}
    >
      {hours.map((hour) => (
        <div
          key={hour}
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-border-soft"
          style={{ top: ((hour * HOUR_MINUTES - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX }}
        />
      ))}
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
              isSelected={selectedKey === block.key}
              onSelect={onSelect}
            />
          );
        })}
        {onMore === null
          ? null
          : layout.more.map((chip) => (
              <WeekGridMoreChip
                key={chip.key}
                chip={chip}
                dayKey={day.key}
                fromMinute={fromMinute}
                onMore={onMore}
              />
            ))}
      </ul>
      {nowTop === null ? null : (
        <div
          aria-hidden="true"
          data-week-now={day.isToday ? 'today' : 'other'}
          className={cn(
            'pointer-events-none absolute inset-x-0 z-10 h-0 border-t',
            day.isToday ? 'border-primary' : 'border-dashed border-primary/40',
          )}
          style={{ top: nowTop }}
        >
          {day.isToday ? (
            <span className="absolute -left-1 -top-[4.5px] size-[7px] rounded-full bg-primary" />
          ) : null}
        </div>
      )}
    </section>
  );
};
