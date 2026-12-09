import type { WeekGridAllDay, WeekGridBlock, WeekGridDay } from '@goodboy/ui';
import type { CalendarEvent, CalendarRoleEntry } from '@goodboy/types';
import { formatClock } from '../../shared/utils/time/formatClock';
import { formatIntl } from '../../shared/utils/time/formatIntl';
import { formatWeekday } from '../../shared/utils/time/formatWeekday';
import { calendarIdentity } from '../session/timeline/calendarIdentity';
import type { MeetingState } from '../meetings/meetingStateOf';
import { adhocEventOf } from './adhocEventOf';
import { dayStartOf } from './dayStartOf';
import { eventCardOf } from './eventCardOf';
import { eventKindOf } from './eventKindOf';
import { eventTitleOf } from './eventTitleOf';

export type CalendarWeek = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly isEmpty: boolean;
};

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
  readonly adhoc?: ReadonlyArray<MeetingState>;
  readonly now: number;
  readonly shown: number;
  readonly days: number;
};

const MINUTE_MS = 60_000;
const SUNDAY = 0;
const SATURDAY = 6;
const DAY_MINUTES = 24 * 60;

type EventParams = {
  readonly event: CalendarEvent;
  readonly roles: ReadonlyArray<CalendarRoleEntry>;
};

type BlockParams = EventParams & {
  readonly dayStart: number;
  readonly now: number;
};

type DayParams = {
  readonly event: CalendarEvent;
  readonly dayStart: number;
  readonly dayEnd: number;
};

const blockOf = ({ event, roles, dayStart, now }: BlockParams): WeekGridBlock => {
  const kind = eventKindOf({ event, roles });
  const title = eventTitleOf({ event, kind });
  const start = Math.max(event.start, dayStart);
  const timeLabel = formatClock({ at: start });
  const card = eventCardOf({ event, now });
  const isEvent = kind === 'event';
  return {
    key: event.id,
    title,
    startMinute: Math.max(0, Math.round((start - dayStart) / MINUTE_MS)),
    endMinute: Math.min(DAY_MINUTES, Math.round((event.end - dayStart) / MINUTE_MS)),
    timeLabel,
    color: calendarIdentity({ sourceId: event.sourceId, calendarId: event.calendarId }),
    isQuiet: kind === 'busy',
    isBand: !isEvent,
    rangeLabel: `${timeLabel} to ${formatClock({ at: event.end })}`,
    phase: card.phase,
    ...(isEvent && {
      reply: card.reply,
      stateLabel: card.stateLabel,
      hasCallLink: card.hasCallLink,
      isJoinable: card.isJoinable,
    }),
    ariaLabel: [timeLabel, title, isEvent ? card.stateLabel : null]
      .filter((part) => part !== null)
      .join(' '),
  };
};

const allDayOf = ({ event, roles }: EventParams): WeekGridAllDay => {
  const kind = eventKindOf({ event, roles });
  const title = eventTitleOf({ event, kind });
  const isCancelled = event.status === 'cancelled';
  return {
    key: event.id,
    title,
    color: calendarIdentity({ sourceId: event.sourceId, calendarId: event.calendarId }),
    isQuiet: kind === 'busy' || isCancelled,
    isStruck: isCancelled,
    ariaLabel: isCancelled ? `All day ${title}, cancelled` : `All day ${title}`,
  };
};

const isOnDay = ({ event, dayStart, dayEnd }: DayParams): boolean =>
  event.start < dayEnd && event.end > dayStart;

type HasEventsParams = {
  readonly day: WeekGridDay;
};

const hasEventsOf = ({ day }: HasEventsParams): boolean =>
  day.blocks.length > 0 || (day.allDay?.length ?? 0) > 0;

type LabelParams = {
  readonly dayStart: number;
};

const dayLabelOf = ({ dayStart }: LabelParams): string =>
  `${formatWeekday({ at: dayStart, isShort: true })} ${formatIntl({
    at: dayStart,
    options: { day: 'numeric', month: 'short' },
  })}`;

type WeekendParams = {
  readonly dayStart: number;
};

const isWeekendDay = ({ dayStart }: WeekendParams): boolean => {
  const weekday = new Date(dayStart).getDay();
  return weekday === SATURDAY || weekday === SUNDAY;
};

export const calendarWeekOf = ({
  events,
  roles,
  adhoc = [],
  now,
  shown,
  days: count,
}: Params): CalendarWeek => {
  const from = dayStartOf({ at: shown });
  const today = dayStartOf({ at: now });
  const timed = events.filter((event) => !event.isAllDay);
  const allDay = events.filter((event) => event.isAllDay);
  const days = Array.from({ length: count }, (_, offset): WeekGridDay => {
    const dayStart = dayStartOf({ at: from, dayOffset: offset });
    const dayEnd = dayStartOf({ at: from, dayOffset: offset + 1 });
    return {
      key: String(dayStart),
      label: dayLabelOf({ dayStart }),
      weekday: formatWeekday({ at: dayStart, isShort: true }),
      date: formatIntl({ at: dayStart, options: { day: 'numeric' } }),
      isToday: dayStart === today,
      isWeekend: isWeekendDay({ dayStart }),
      allDay: allDay
        .filter((event) => isOnDay({ event, dayStart, dayEnd }))
        .sort((first, second) => first.title.localeCompare(second.title))
        .map((event) => allDayOf({ event, roles })),
      blocks: [
        ...timed
          .filter((event) => isOnDay({ event, dayStart, dayEnd }))
          .map((event) => ({ at: event.start, block: blockOf({ event, roles, dayStart, now }) })),
        ...adhoc.flatMap((state) => {
          const block = adhocEventOf({ state, dayStart, dayEnd, now });
          return block === null ? [] : [{ at: state.meeting.startAt, block }];
        }),
      ]
        .sort((first, second) => first.at - second.at)
        .map((entry) => entry.block),
    };
  });
  return { days, isEmpty: !days.some((day) => hasEventsOf({ day })) };
};
