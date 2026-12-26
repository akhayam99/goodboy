import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { CAL_GUTTER_PX } from '../../calendarGeometry';
import type { WeekGridDay, WeekGridMoreRenderParams, WeekGridSelectParams } from './types';
import { WeekGridAllDayItem } from './WeekGridAllDayItem';
import { WeekGridAllDayMore } from './WeekGridAllDayMore';

type Props = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly template: string;
  readonly selectedKey: string | null;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
  readonly renderMore: ((params: WeekGridMoreRenderParams) => ReactNode) | null;
};

const HEAD_EDGE = 'inset 0 -1px 0 color-mix(in oklch, var(--color-border-soft) 60%, transparent)';

export const WeekGridHead = ({ days, template, selectedKey, onSelect, renderMore }: Props) => {
  const hasAllDay = days.some((day) => (day.allDay?.length ?? 0) > 0);
  return (
    <div
      data-week-head=""
      className="sticky-surface-head sticky top-0 z-20"
      style={{ boxShadow: HEAD_EDGE }}
    >
      <div className="grid" style={{ gridTemplateColumns: template }}>
        <div style={{ width: CAL_GUTTER_PX }} aria-hidden="true" />
        {days.map((day) => (
          <h3
            key={day.key}
            aria-label={day.label}
            data-today={day.isToday ? '' : undefined}
            className="flex min-w-0 items-center gap-1 truncate px-2 pb-2 pt-2"
          >
            <span
              className={cn(
                'text-meta',
                day.isToday ? 'text-foreground' : 'text-muted-foreground',
                day.isWeekend && !day.isToday && 'text-faint-foreground',
              )}
            >
              {day.weekday}
            </span>
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-heading tabular-nums',
                day.isToday ? 'bg-primary-solid text-on-primary' : 'text-foreground',
              )}
            >
              {day.date}
            </span>
          </h3>
        ))}
      </div>
      {hasAllDay ? (
        <div className="grid pb-1" style={{ gridTemplateColumns: template }}>
          <span className="flex items-center justify-end pr-2 text-chip text-faint-foreground opacity-80">
            All day
          </span>
          {days.map((day) => {
            const [first, ...rest] = day.allDay ?? [];
            return (
              <ul
                key={day.key}
                aria-label={`${day.label} all day`}
                className="flex min-w-0 items-center gap-0.5 px-1"
              >
                {first === undefined ? null : (
                  <WeekGridAllDayItem
                    item={first}
                    isSelected={selectedKey === first.key}
                    onSelect={onSelect}
                  />
                )}
                {rest.length === 0 ? null : (
                  <WeekGridAllDayMore dayKey={day.key} items={rest} renderMore={renderMore} />
                )}
              </ul>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
