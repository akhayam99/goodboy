import type { CalendarDay } from '../../../store/slices/calendar/state';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatClock } from '../../../shared/utils/time/formatClock';
import type { CalendarRange } from '@goodboy/types';
import type { Answer, AnswerRefresh, AnswerTarget } from '../answer';
import { answerOf } from './answerOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

const CALENDAR: AnswerTarget = { kind: 'place', place: 'calendar' };

type DayParams = {
  readonly now: number;
};

type Day = {
  readonly from: number;
  readonly to: number;
};

type RefreshParams = {
  readonly state: AppStore;
  readonly shown: CalendarDay | null;
  readonly day: Day;
  readonly isTodayKnown: boolean;
};

const coveringOf = ({ shown, day }: Pick<RefreshParams, 'shown' | 'day'>): CalendarRange =>
  shown === null
    ? { from: day.from, to: day.to }
    : { from: Math.min(shown.range.from, day.from), to: Math.max(shown.range.to, day.to) };

const refreshOf = ({ state, shown, day, isTodayKnown }: RefreshParams): AnswerRefresh | null =>
  state.calendarSources.length === 0
    ? null
    : {
        workspaceId: null,
        sessionIds: [],
        calendar: coveringOf({ shown, day }),
        ...(isTodayKnown ? {} : { isOfferedNow: true }),
      };

const todayRangeOf = ({ now }: DayParams): Day => {
  const date = new Date(now);
  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const to = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
  return { from, to };
};

export const todayAnswerOf = ({ state, now }: Params): Answer => {
  const day = todayRangeOf({ now });
  const shown = state.calendarDay;
  const isTodayKnown = shown !== null && shown.range.from <= day.from && shown.range.to >= day.to;
  const events = isTodayKnown
    ? shown.events
        .filter((event) => event.start < day.to && event.end > day.from)
        .sort((a, b) => a.start - b.start)
    : [];
  const due = state.captureEntries.filter(
    (entry) => entry.doneAt === null && entry.dueAt !== null && entry.dueAt < day.to,
  );
  const next = events.find((event) => !event.isAllDay && event.start >= now);
  const nextText =
    next === undefined ? '' : `, next ${next.title} at ${formatClock({ at: next.start })}`;
  return answerOf({
    headline: isTodayKnown
      ? `${countNoun({ count: events.length, one: 'event' })} today${nextText}`
      : "Today's events aren't loaded yet",
    now,
    facts: [
      { label: 'Due today', value: due.length === 0 ? 'Nothing' : String(due.length) },
      ...(isTodayKnown ? [] : [{ label: 'Calendar', value: 'Not read yet' }]),
    ],
    refresh: refreshOf({ state, shown, day, isTodayKnown }),
    target: CALENDAR,
    items: [
      ...events.map((event, index) => ({
        key: `event:${index}`,
        label: event.title,
        detail: event.isAllDay ? 'All day' : formatClock({ at: event.start }),
        target: CALENDAR,
      })),
      ...due.map((entry) => ({
        key: `due:${entry.id}`,
        label: entry.text,
        detail: 'Due',
        target: CALENDAR,
      })),
    ],
  });
};
