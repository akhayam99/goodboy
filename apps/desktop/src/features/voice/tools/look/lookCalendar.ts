import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { LookBase } from './lookParams';
import { calendarRangeOf, type CalendarLookRange } from './calendarRangeOf';

type Params = Pick<LookBase, 'state'> & {
  readonly now: number;
  readonly range?: CalendarLookRange;
};

export const lookCalendar = ({ state, now, range = 'today' }: Params) => {
  const wanted = calendarRangeOf({ now, range });
  const shown = state.calendarDay;
  const isCovered =
    shown !== null && shown.range.from <= wanted.from && shown.range.to >= wanted.to;
  if (!isCovered) {
    return { range, coverage: 'notLoaded', events: [] };
  }
  return {
    range,
    coverage: 'loaded',
    events: shown.events
      .filter((event) => event.start < wanted.to && event.end > wanted.from)
      .sort((a, b) => a.start - b.start)
      .map((event) => ({
        title: untrustedBlock({ source: 'a calendar event title', text: event.title }),
        starts: event.isAllDay ? 'all day' : formatClock({ at: event.start }),
        ends: event.isAllDay ? null : formatClock({ at: event.end }),
        location:
          event.location === null
            ? null
            : untrustedBlock({ source: 'a calendar event location', text: event.location }),
      })),
  };
};
