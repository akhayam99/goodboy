import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { isRecorderActive } from '../calendar/chip/isRecorderActive';

export type MeetingMoment =
  | 'before'
  | 'no-link'
  | 'no-mic'
  | 'live'
  | 'mic-paused'
  | 'paused'
  | 'left'
  | 'stopping'
  | 'saved';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly meetingId: string;
  readonly hasLink: boolean;
  readonly hasTranscript: boolean;
};

export const meetingMomentOf = ({
  snapshot,
  meetingId,
  hasLink,
  hasTranscript,
}: Params): MeetingMoment => {
  const own = snapshot !== null && snapshot.meetingKey === meetingId ? snapshot : null;
  if (own !== null && isRecorderActive({ snapshot: own })) {
    if (own.state === 'stopping') {
      return 'stopping';
    }
    if (own.state === 'paused') {
      return own.pauseCause === 'left' ? 'left' : 'paused';
    }
    return own.isMicPaused ? 'mic-paused' : 'live';
  }
  if (own !== null && own.state === 'failed' && own.failure !== null) {
    return 'no-mic';
  }
  if (hasTranscript) {
    return 'saved';
  }
  return hasLink ? 'before' : 'no-link';
};
