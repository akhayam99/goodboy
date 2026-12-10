import type { Meeting } from '@goodboy/types';
import type { MeetingState } from '../meetingStateOf';
import { callFamilyOf } from './callFamilyOf';
import { SUGGEST_GAP_MS } from './rejoinLimits';

type Params = {
  readonly meeting: Meeting;
  readonly states: ReadonlyArray<MeetingState>;
};

type StateParams = {
  readonly state: MeetingState;
};

const isHeard = ({ state }: StateParams): boolean =>
  state.transcriptMinutes !== null && !state.isTranscribing;

export const mergeSuggestionOf = ({ meeting, states }: Params): Meeting | null => {
  const family = callFamilyOf({ meeting });
  const self = states.find((state) => state.meeting.id === meeting.id);
  if (family === null || self === undefined || !isHeard({ state: self })) {
    return null;
  }
  let best: Meeting | null = null;
  for (const state of states) {
    const other = state.meeting;
    if (
      other.id === meeting.id ||
      callFamilyOf({ meeting: other }) !== family ||
      !isHeard({ state })
    ) {
      continue;
    }
    const gap = meeting.startAt - other.endAt;
    if (other.startAt >= meeting.startAt || gap > SUGGEST_GAP_MS) {
      continue;
    }
    if (best === null || other.endAt > best.endAt) {
      best = other;
    }
  }
  return best;
};
