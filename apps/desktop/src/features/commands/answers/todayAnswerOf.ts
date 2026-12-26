import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { dueNotesOf } from '../../capture/dueNotesOf';
import type { Answer, AnswerTarget } from '../answer';
import { answerOf } from './answerOf';
import { isTodayKnownOf } from './isTodayKnownOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

const CALENDAR: AnswerTarget = { kind: 'place', place: 'calendar' };
const NOTES: AnswerTarget = { kind: 'place', place: 'notes' };

type DayParams = {
  readonly now: number;
};

type Day = {
  readonly from: number;
  readonly to: number;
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
  const isTodayKnown = isTodayKnownOf({ state, now });
  const events =
    isTodayKnown && shown !== null
      ? shown.events
          .filter((event) => event.start < day.to && event.end > day.from)
          .sort((a, b) => a.start - b.start)
      : [];
  const { late, today } = dueNotesOf({ entries: state.captureEntries, now });
  const due = [...late, ...today];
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
        target: NOTES,
      })),
    ],
  });
};
