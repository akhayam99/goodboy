import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';

type Params = {
  readonly event: CalendarEvent;
};

export const openMeetingPage = async ({ event }: Params): Promise<void> => {
  await useAppStore.getState().openMeetingForEvent({ event, now: Date.now() });
};
