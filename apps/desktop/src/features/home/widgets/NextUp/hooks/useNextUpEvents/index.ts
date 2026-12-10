import { useCallback, useEffect, useRef, useState } from 'react';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { CHECK_STATE } from '../../../../../../store/slices/notifications/errorRecovery';
import { startPoll } from '../../../../../../shared/lib/usePoll/startPoll';
import { dayStartOf } from '../../../../../calendar/dayStartOf';
import { listLiveCalendarEvents } from '../../../../../calendar/listLiveCalendarEvents';

const RELOAD_EVERY_MS = 5 * 60_000;

const LOOKAHEAD_DAYS = 3;

type Params = {
  readonly today: number;
};

export type NextUpLoaded =
  | Readonly<{ status: 'loading' }>
  | Readonly<{ status: 'failed' }>
  | Readonly<{
      status: 'ready';
      events: ReadonlyArray<CalendarEvent>;
      failedSources: number;
    }>;

type NextUpEvents = {
  readonly isConnected: boolean;
  readonly isSourcesReady: boolean;
  readonly sourcesError: string | null;
  readonly retrySources: () => void;
  readonly loaded: NextUpLoaded;
  readonly retry: () => void;
};

export const useNextUpEvents = ({ today }: Params): NextUpEvents => {
  const [isReady, setIsReady] = useState(false);
  const [loaded, setLoaded] = useState<NextUpLoaded>({ status: 'loading' });
  const sources = useAppStore((state) => state.calendarSources);
  const sourcesError = useAppStore((state) => state.calendarSourcesError);
  const latestRef = useRef(0);
  const isLiveRef = useRef(true);

  const loadSources = useCallback((): void => {
    void useAppStore
      .getState()
      .loadCalendarSources()
      .then(() => {
        if (isLiveRef.current) {
          setIsReady(true);
        }
      });
  }, []);

  useEffect(() => {
    isLiveRef.current = true;
    loadSources();
    return () => {
      isLiveRef.current = false;
    };
  }, [loadSources]);

  const retrySources = useCallback((): void => {
    setIsReady(false);
    loadSources();
  }, [loadSources]);

  const load = useCallback(async (): Promise<void> => {
    latestRef.current += 1;
    const mine = latestRef.current;
    const refs = sources.map((source) => ({ id: source.id, kind: source.kind }));
    if (refs.length === 0) {
      setLoaded({ status: 'ready', events: [], failedSources: 0 });
      return;
    }
    try {
      const listed = await listLiveCalendarEvents({
        sources: refs,
        from: today,
        to: dayStartOf({ at: today, dayOffset: LOOKAHEAD_DAYS }),
      });
      if (mine !== latestRef.current) {
        return;
      }
      setLoaded({
        status: 'ready',
        events: listed.items,
        failedSources: listed.failedSources.length,
      });
    } catch (error) {
      if (mine !== latestRef.current) {
        return;
      }
      setLoaded((previous) => (previous.status === 'ready' ? previous : { status: 'failed' }));
      await useAppStore.getState().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't load your next meetings",
        error,
        coalesceKey: 'home-next-up',
      });
    }
  }, [sources, today]);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    const stop = startPoll({
      run: () => void load(),
      everyMs: RELOAD_EVERY_MS,
      gate: 'visible',
      isImmediate: true,
    });
    return () => {
      stop();
      latestRef.current += 1;
    };
  }, [isReady, load]);

  const retry = useCallback((): void => {
    setLoaded({ status: 'loading' });
    void load();
  }, [load]);

  return {
    isConnected: sources.length > 0,
    isSourcesReady: isReady,
    sourcesError,
    retrySources,
    loaded,
    retry,
  };
};
