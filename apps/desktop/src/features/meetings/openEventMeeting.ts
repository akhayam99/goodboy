import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';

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
    fromEventId: event.id,
  });
};
