import type { MeetingId } from '@goodboy/types';
import type { AppState } from '../../types';
import { calendarEntryOf } from '../drawer/calendar/calendarEntryOf';

type Params = {
  readonly state: Pick<AppState, 'meetingsView' | 'drawer' | 'drawerBack'>;
  readonly meetingId: MeetingId;
};

export const isMeetingOpen = ({ state, meetingId }: Params): boolean => {
  const view = state.meetingsView;
  if (view.kind === 'meeting' && view.meetingId === meetingId) {
    return true;
  }
  const entry = calendarEntryOf({ state });
  return entry?.kind === 'calendar-meeting' && entry.payload.meetingId === meetingId;
};
