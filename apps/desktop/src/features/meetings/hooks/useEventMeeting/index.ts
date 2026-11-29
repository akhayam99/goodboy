import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { meetingStateForEventOf } from '../../meetingStateForEventOf';
import type { MeetingState } from '../../meetingStateOf';
import { useMeetingsLoad } from '../useMeetingsLoad';

type Params = {
  readonly event: CalendarEvent;
};

export const useEventMeeting = ({ event }: Params): MeetingState | null => {
  useMeetingsLoad();
  const list = useAppStore((state) => state.meetingsList);
  return meetingStateForEventOf({ list, event });
};
