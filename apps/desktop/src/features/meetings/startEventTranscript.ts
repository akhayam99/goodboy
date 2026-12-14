import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';
import { startMeetingTranscript } from './startMeetingTranscript';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

export const startEventTranscript = async ({ event, now }: Params): Promise<void> => {
  const result = await useAppStore.getState().ensureEventMeeting({ event, now });
  if (!result.isOk) {
    return;
  }
  await startMeetingTranscript({
    meetingKey: result.value.id,
    title: result.value.titleSnapshot,
  });
  await useAppStore.getState().loadMeetings();
};
