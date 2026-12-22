import { calendarRangeOf } from '../../calendar/calendarRangeOf';
import { dayStartOf } from '../../calendar/dayStartOf';
import { listCalendarEvents } from '../../calendar/listCalendarEvents';
import type { AppStore } from '../../../store/store';
import { isTodayKnownOf } from './isTodayKnownOf';

type Params = {
  readonly getState: () => AppStore;
  readonly now: number;
};

const MISSED = "Couldn't read your calendar.";

export const loadTodayEvents = async ({ getState, now }: Params): Promise<string | null> => {
  if (isTodayKnownOf({ state: getState(), now })) {
    return null;
  }
  if (getState().calendarSources.length === 0) {
    await getState().loadCalendarSources();
  }
  await getState().loadCalendarEvents({
    range: calendarRangeOf({ from: dayStartOf({ at: now }), days: 2 }),
    listEvents: listCalendarEvents,
  });
  const after = getState();
  if (after.calendarEventsError !== null) {
    return after.calendarEventsError;
  }
  return isTodayKnownOf({ state: after, now }) ? null : MISSED;
};
