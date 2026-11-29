import { cn } from '../../cn';
import { CAL_GUTTER_PX } from '../../calendarGeometry';
import type { WeekGridDay, WeekGridSelectParams } from './types';
import { WeekGridAllDayItem } from './WeekGridAllDayItem';

type Props = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly template: string;
  readonly selectedKey: string | null;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
};

export const WeekGridHead = ({ days, template, selectedKey, onSelect }: Props) => {
  const hasAllDay = days.some((day) => (day.allDay?.length ?? 0) > 0);
  return (
    <div data-week-head="" className="sticky top-0 z-20 bg-background">
      <div className="grid" style={{ gridTemplateColumns: template }}>
        <div style={{ width: CAL_GUTTER_PX }} aria-hidden="true" />
        {days.map((day) => (
          <h3
            key={day.key}
            aria-label={day.label}
            data-today={day.isToday ? '' : undefined}
            className="flex min-w-0 items-baseline gap-1 truncate border-l border-transparent px-2 pb-2 pt-2"
          >
            <span
              className={cn(
                'text-eyebrow',
                day.isToday ? 'text-primary' : 'text-muted-foreground',
                day.isWeekend && !day.isToday && 'text-faint-foreground',
              )}
            >
              {day.weekday}
            </span>
            <span
              className={cn(
                'rounded-md px-2 text-heading tabular-nums',
                day.isToday ? 'bg-primary-solid text-on-primary' : 'text-foreground',
              )}
            >
              {day.date}
            </span>
          </h3>
        ))}
      </div>
      {hasAllDay ? (
        <div
          className="grid border-b border-border-soft pb-1"
          style={{ gridTemplateColumns: template }}
        >
          <span className="flex items-center justify-end pr-2 text-chip text-faint-foreground">
            All day
          </span>
          {days.map((day) => (
            <ul
              key={day.key}
              aria-label={`${day.label} all day`}
              className="flex min-w-0 flex-col gap-0.5 px-1"
            >
              {(day.allDay ?? []).map((item) => (
                <WeekGridAllDayItem
                  key={item.key}
                  item={item}
                  isSelected={selectedKey === item.key}
                  onSelect={onSelect}
                />
              ))}
            </ul>
          ))}
        </div>
      ) : (
        <div className="border-b border-border-soft" />
      )}
    </div>
  );
};
