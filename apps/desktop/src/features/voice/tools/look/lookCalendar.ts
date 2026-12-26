import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { CalendarEvent } from '@goodboy/types';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { formatDayMonth } from '../../../../shared/utils/time/formatDayMonth';
import { formatWeekday } from '../../../../shared/utils/time/formatWeekday';
import type { LookBase } from './lookParams';
import { calendarRangeOf, type CalendarLookRange } from './calendarRangeOf';

type Params = Pick<LookBase, 'state'> & {
  readonly now: number;
  readonly range?: CalendarLookRange;
};

type EventParams = {
  readonly event: CalendarEvent;
};

const MAX_TITLE_CHARS = 60;

const eventLineOf = ({ event }: EventParams): string => {
  const when = event.isAllDay
    ? 'all day'
    : `${formatClock({ at: event.start })} to ${formatClock({ at: event.end })}`;
  const title = event.title.replace(/\s+/g, ' ').slice(0, MAX_TITLE_CHARS);
  const place =
    event.location === null
      ? ''
      : `, at ${event.location.replace(/\s+/g, ' ').slice(0, MAX_TITLE_CHARS)}`;
  return `${when} ${title}${place}`;
};

export const lookCalendar = ({ state, now, range = 'today' }: Params) => {
  const wanted = calendarRangeOf({ now, range });
  const shown = state.calendarDay;
  const isCovered =
    shown !== null && shown.range.from <= wanted.from && shown.range.to >= wanted.to;
  if (!isCovered) {
    return { range, coverage: 'notLoaded', days: [], count: 0 };
  }
  const events = shown.events
    .filter((event) => event.start < wanted.to && event.end > wanted.from)
    .sort((a, b) => a.start - b.start);
  const byDay = new Map<string, Array<string>>();
  for (const event of events) {
    const at = Math.max(event.start, wanted.from);
    const day = `${formatWeekday({ at })} ${formatDayMonth({ at })}`;
    byDay.set(day, [...(byDay.get(day) ?? []), eventLineOf({ event })]);
  }
  return {
    range,
    coverage: 'loaded',
    count: events.length,
    days: [...byDay].map(([day, lines]) => ({
      day,
      events: untrustedBlock({ source: 'calendar events', text: lines.join('\n') }),
    })),
  };
};
