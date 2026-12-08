import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { calendarRangeOf } from '../../calendarRangeOf';
import { dayStartOf } from '../../dayStartOf';
import { listCalendarEvents } from '../../listCalendarEvents';

const RELOAD_EVERY_MS = 5 * 60_000;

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
        range: calendarRangeOf({ from, days }),
        listEvents: listCalendarEvents,
      });
    };
    return startPoll({ run, everyMs: RELOAD_EVERY_MS, gate: 'visible', isImmediate: true });
  }, [isReady, sources, roles, from, days]);

  const reload = useCallback(async (): Promise<void> => {
    const state = useAppStore.getState();
    await state.loadCalendarSources();
    const afterSources = useAppStore.getState();
    const latestShown = afterSources.calendarShownDay ?? today;
    await afterSources.loadCalendarEvents({
      range: calendarRangeOf({ from: latestShown, days }),
      listEvents: listCalendarEvents,
    });
  }, [today, days]);

  return { isReady, reload };
};
