import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';
import { startMeetingTranscript } from './startMeetingTranscript';
import { useStartedMeetingStore } from './startedMeetingStore';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
};

export const startEventTranscript = async ({ event, now }: Params): Promise<void> => {
  const result = await useAppStore.getState().ensureEventMeeting({ event, now });
  if (!result.isOk) {
    return;
  }
  useStartedMeetingStore.setState((state) => ({
    byEventId: { ...state.byEventId, [event.id]: result.value },
  }));
  await startMeetingTranscript({
    meetingKey: result.value.id,
    title: result.value.titleSnapshot,
  });
  await useAppStore.getState().loadMeetings();
};
