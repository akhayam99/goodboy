import type { MeetingId } from '@goodboy/types';
import type { AppState } from '../../types';

type Params = {
  readonly state: Pick<AppState, 'meetingsView' | 'drawer'>;
  readonly meetingId: MeetingId;
};

export const isMeetingOpen = ({ state, meetingId }: Params): boolean => {
  const view = state.meetingsView;
  if (view.kind === 'meeting' && view.meetingId === meetingId) {
    return true;
  }
  const drawer = state.drawer;
  return drawer?.kind === 'calendar-meeting' && drawer.payload.meetingId === meetingId;
};
