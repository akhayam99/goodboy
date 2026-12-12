import { useCallback, useEffect, useRef } from 'react';
import { useAppStore } from '../../../../store';
import { adhocMeetingIdOf, ADHOC_KEY_PREFIX } from '../../adhocEventOf';
import { brandId, type MeetingId } from '@goodboy/types';
import { calendarEntryOf } from '../../../../store/slices/drawer/calendar/calendarEntryOf';
import { isCalendarDrawer } from '../../../../store/slices/drawer/calendar/isCalendarDrawer';

type EventParams = {
  readonly id: string;
};

type CalendarDrawers = {
  readonly selectedId: string | null;
  readonly openEvent: (params: EventParams) => void;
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
  const selectedId = useAppStore((state) => {
    const entry = calendarEntryOf({ state });
    if (entry?.kind === 'calendar-meeting') {
      return `${ADHOC_KEY_PREFIX}${entry.payload.meetingId}`;
    }
    return entry?.kind === 'calendar-event' ? entry.payload.eventId : null;
  });

  const isNotesOpen = useAppStore((state) => calendarEntryOf({ state })?.kind === 'calendar-notes');

  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      queueMicrotask(() => {
        if (!isMountedRef.current) {
          closeCalendarDrawers();
        }
      });
    };
  }, []);

  const openEvent = useCallback(({ id }: EventParams) => {
    const { openDrawer, closeDrawerEntry, openMeetingDrawer } = useAppStore.getState();
    const entry = calendarEntryOf({ state: useAppStore.getState() });
    const meetingId = adhocMeetingIdOf({ key: id });
    if (meetingId !== null) {
      if (entry?.kind === 'calendar-meeting' && entry.payload.meetingId === meetingId) {
        closeDrawerEntry({ entry });
        return;
      }
      void openMeetingDrawer({
        meetingId: brandId<MeetingId>({ value: meetingId }),
        fromEventId: null,
      });
      return;
    }
    if (entry?.kind === 'calendar-event' && entry.payload.eventId === id) {
      closeDrawerEntry({ entry });
      return;
    }
    openDrawer({ kind: 'calendar-event', sessionId: null, payload: { eventId: id } });
  }, []);

  const openAdd = useCallback(() => {
    useAppStore.getState().openDrawer({ kind: 'calendar-add', sessionId: null, payload: null });
  }, []);

  const toggleNotes = useCallback(() => {
    const { openDrawer, closeDrawerEntry } = useAppStore.getState();
    const entry = calendarEntryOf({ state: useAppStore.getState() });
    if (entry?.kind === 'calendar-notes') {
      closeDrawerEntry({ entry });
      return;
    }
    openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: 'yourList' } });
  }, []);

  return { selectedId, openEvent, openAdd, isNotesOpen, toggleNotes };
};
