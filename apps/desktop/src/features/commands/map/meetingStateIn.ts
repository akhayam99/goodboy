import type { AppStore } from '../../../store/store';
import type { MeetingState } from '../../meetings/meetingStateOf';

type Params = {
  readonly state: AppStore;
  readonly meetingId: string;
};

export const meetingStateIn = ({ state, meetingId }: Params): MeetingState | null =>
  (state.meetingsList ?? []).find((entry) => entry.meeting.id === meetingId) ?? null;
