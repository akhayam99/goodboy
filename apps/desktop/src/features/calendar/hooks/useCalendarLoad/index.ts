import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { calendarRangeOf } from '../../calendarRangeOf';
import { dayStartOf } from '../../dayStartOf';
import { listCalendarEvents } from '../../listCalendarEvents';

const RELOAD_EVERY_MS = 5 * 60_000;
const MIN_LOADED_DAYS = 2;

type Params = {
  readonly now: number;
  readonly shown: number;
  readonly days: number;
};

type CalendarLoad = {
  readonly isReady: boolean;
  readonly reload: () => Promise<void>;
};

export const useCalendarLoad = ({ now, shown, days }: Params): CalendarLoad => {
  const [isReady, setIsReady] = useState(false);
  const sources = useAppStore((state) => state.calendarSources);
  const roles = useAppStore((state) => state.calendarRoles);
  const today = dayStartOf({ at: now });
  const from = dayStartOf({ at: shown });
  const widest = useRef({ from, days: MIN_LOADED_DAYS });
  if (widest.current.from !== from) {
    widest.current = { from, days: MIN_LOADED_DAYS };
  }
  widest.current = { from, days: Math.max(widest.current.days, days) };
  const loadDays = widest.current.days;

  useEffect(() => {
    let isLive = true;
    void useAppStore
      .getState()
      .loadCalendarSources()
      .then(() => {
        if (isLive) {
          setIsReady(true);
        }
      });
    return () => {
      isLive = false;
    };
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    const run = (): void => {
      void useAppStore.getState().loadCalendarEvents({
        range: calendarRangeOf({ from, days: loadDays }),
        listEvents: listCalendarEvents,
      });
    };
    return startPoll({ run, everyMs: RELOAD_EVERY_MS, gate: 'visible', isImmediate: true });
  }, [isReady, sources, roles, from, loadDays]);

  const reload = useCallback(async (): Promise<void> => {
    const state = useAppStore.getState();
    await state.loadCalendarSources();
    const afterSources = useAppStore.getState();
    const latestShown = afterSources.calendarShownDay ?? today;
    await afterSources.loadCalendarEvents({
      range: calendarRangeOf({ from: latestShown, days: Math.max(days, MIN_LOADED_DAYS) }),
      listEvents: listCalendarEvents,
    });
  }, [today, days]);

  return { isReady, reload };
};
