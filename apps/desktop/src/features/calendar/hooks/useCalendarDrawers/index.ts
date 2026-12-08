import { useCallback, useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { isCalendarDrawer } from '../../../../store/slices/drawer/calendar/isCalendarDrawer';

type EventParams = {
  readonly id: string;
};

type MoreParams = {
  readonly keys: ReadonlyArray<string>;
};

type CalendarDrawers = {
  readonly selectedId: string | null;
  readonly openEvent: (params: EventParams) => void;
  readonly openMore: (params: MoreParams) => void;
  readonly openAdd: () => void;
  readonly isNotesOpen: boolean;
  readonly toggleNotes: () => void;
};

const closeCalendarDrawers = (): void => {
  const { drawer, drawerBack, closeDrawerEntry } = useAppStore.getState();
  for (const entry of [drawer, drawerBack]) {
    if (entry !== null && isCalendarDrawer({ entry })) {
      closeDrawerEntry({ entry });
    }
  }
};

export const useCalendarDrawers = (): CalendarDrawers => {
  const selectedId = useAppStore((state) =>
    state.drawer?.kind === 'calendar-event' ? state.drawer.payload.eventId : null,
  );

  const isNotesOpen = useAppStore((state) => state.drawer?.kind === 'calendar-notes');

  useEffect(() => closeCalendarDrawers, []);

  const openEvent = useCallback(({ id }: EventParams) => {
    const { drawer, openDrawer, closeDrawerEntry } = useAppStore.getState();
    if (drawer?.kind === 'calendar-event' && drawer.payload.eventId === id) {
      closeDrawerEntry({ entry: drawer });
      return;
    }
    openDrawer({ kind: 'calendar-event', sessionId: null, payload: { eventId: id } });
  }, []);

  const openMore = useCallback(({ keys }: MoreParams) => {
    useAppStore
      .getState()
      .openDrawer({ kind: 'calendar-more', sessionId: null, payload: { keys } });
  }, []);

  const openAdd = useCallback(() => {
    useAppStore.getState().openDrawer({ kind: 'calendar-add', sessionId: null, payload: null });
  }, []);

  const toggleNotes = useCallback(() => {
    const { drawer, openDrawer, closeDrawerEntry } = useAppStore.getState();
    if (drawer?.kind === 'calendar-notes') {
      closeDrawerEntry({ entry: drawer });
      return;
    }
    openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: 'yourList' } });
  }, []);

  return { selectedId, openEvent, openMore, openAdd, isNotesOpen, toggleNotes };
};
