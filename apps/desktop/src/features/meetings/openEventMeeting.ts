import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';
import { meetingTabOf } from './meetingTabOf';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

export const openEventMeeting = async ({ event, now }: Params): Promise<void> => {
  const { ensureEventMeeting } = useAppStore.getState();
  const result = await ensureEventMeeting({ event, now });
  if (!result.isOk) {
    return;
  }
  const { drawer, openMeetingDrawer } = useAppStore.getState();
  if (drawer?.kind !== 'calendar-event' || drawer.payload.eventId !== event.id) {
    return;
  }
  await openMeetingDrawer({
    meetingId: result.value.id,
    tab: meetingTabOf({ startAt: event.start, endAt: event.end, now }),
    fromEventId: event.id,
  });
};
