import { useAppStore } from '../../store';
import { readMeetingDetail } from '../../store/slices/meetings/readMeetingDetail';
import type { MeetingActionTarget } from '../actions/types';
import { meetingDetailMarkdownOf } from './meetingDetailMarkdownOf';
import type { MeetingState } from './meetingStateOf';
import { meetingTargetOf } from './meetingTargetOf';

type Params = {
  readonly state: MeetingState;
};

const GONE = 'That meeting is gone.';

export const storedMeetingTargetOf = ({ state }: Params): MeetingActionTarget | null => {
  const meetingId = state.meeting.id;
  return meetingTargetOf({
    state,
    states: useAppStore.getState().meetingsList,
    markdownOf: async () => {
      const detail = await readMeetingDetail({ meetingId });
      if (detail === null) {
        throw new Error(GONE);
      }
      return meetingDetailMarkdownOf({ detail });
    },
    onDelete: () =>
      void useAppStore
        .getState()
        .deleteMeetingWithUndo({ meetingId, minutes: state.transcriptMinutes ?? 0 }),
  });
};
