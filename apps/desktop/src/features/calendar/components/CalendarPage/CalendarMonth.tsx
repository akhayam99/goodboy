import { useEffect, useState } from 'react';
import { Button, IconButton, cn } from '@goodboy/ui';
import { ChevronLeft, ChevronRight } from '@goodboy/ui/icons';
import { formatIntl } from '../../../../shared/utils/time/formatIntl';
import { dayStartOf } from '../../dayStartOf';
import { monthCellsOf } from '../../monthCellsOf';
import { monthStartOf } from '../../monthStartOf';
import { monthStepOf } from '../../monthStepOf';

type Props = {
  readonly shown: number;
  readonly days: number;
  readonly now: number;
  readonly onPick: (day: number) => void;
};

const WEEKDAY_FIRST = dayStartOf({ at: new Date(2024, 0, 1).getTime() });
const WEEKDAYS = Array.from({ length: 7 }, (_, offset) =>
  formatIntl({
    at: dayStartOf({ at: WEEKDAY_FIRST, dayOffset: offset }),
    options: { weekday: 'narrow' },
  }),
);

export const CalendarMonth = ({ shown, days, now, onPick }: Props) => {
  const [month, setMonth] = useState(() => monthStartOf({ at: shown }));
  useEffect(() => {
    setMonth(monthStartOf({ at: shown }));
  }, [shown]);
  const today = dayStartOf({ at: now });
  const cells = monthCellsOf({ month, shown, days, today });
  const title = formatIntl({ at: month, options: { month: 'long', year: 'numeric' } });
  return (
    <section aria-label="Month" data-calendar-month="" className="flex min-w-0 flex-col gap-1">
      <div className="flex h-7 items-center gap-1">
        <h3 className="min-w-0 flex-1 truncate text-meta text-foreground">{title}</h3>
        <IconButton
          icon={ChevronLeft}
          label="Previous month"
          size="xs"
          onClick={() => setMonth((current) => monthStepOf({ month: current, direction: -1 }))}
        />
        <IconButton
          icon={ChevronRight}
          label="Next month"
          size="xs"
          onClick={() => setMonth((current) => monthStepOf({ month: current, direction: 1 }))}
        />
      </div>
      <div className="grid grid-cols-7 text-center text-chip text-faint-foreground">
        {WEEKDAYS.map((weekday, index) => (
          <span key={index} aria-hidden="true" className="flex h-5 items-center justify-center">
            {weekday}
          </span>
        ))}
      </div>
      <div role="grid" aria-label={title} className="grid grid-cols-7">
        {cells.map((cell) => (
          <Button
            key={cell.day}
            size="xs"
            variant="ghost"
            role="gridcell"
            aria-label={formatIntl({
              at: cell.day,
              options: { weekday: 'long', day: 'numeric', month: 'long' },
            })}
            aria-current={cell.isToday ? 'date' : undefined}
            data-in-shown-range={cell.isInShownRange ? '' : undefined}
            onClick={() => onPick(cell.day)}
            className={cn(
              'w-full justify-center px-0 tabular-nums',
              (cell.isOutside || cell.isPast) && 'text-faint-foreground',
              cell.isInShownRange && 'bg-subtle',
              cell.isToday && 'bg-primary-solid text-on-primary hover:bg-primary-solid-hover',
            )}
          >
            {cell.date}
          </Button>
        ))}
      </div>
    </section>
  );
};
