import type { MeetingId } from '@goodboy/types';
import { useCallChipRecorderStore } from '../../../calendar/chip/callChipRecorderStore';
import { meetingMomentOf } from '../../meetingMomentOf';

type Params = {
  readonly meetingId: MeetingId;
};

export const useIsCallLive = ({ meetingId }: Params): boolean => {
  const snapshot = useCallChipRecorderStore((state) => state.snapshot);
  return meetingMomentOf({ snapshot, meetingId, hasLink: true, hasTranscript: true }) !== 'saved';
};
