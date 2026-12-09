import type { Meeting } from '@goodboy/types';
import { callFamilyOf } from './callFamilyOf';
import { REJOIN_GAP_MS } from './rejoinLimits';

type Params = {
  readonly family: string;
  readonly now: number;
  readonly recent: ReadonlyArray<Meeting>;
  readonly liveIds: ReadonlyArray<string>;
};

export const rejoinMeetingOf = ({ family, now, recent, liveIds }: Params): Meeting | null => {
  let best: Meeting | null = null;
  for (const meeting of recent) {
    if (callFamilyOf({ meeting }) !== family || liveIds.includes(meeting.id)) {
      continue;
    }
    const gap = now - meeting.endAt;
    if (gap < 0 || gap > REJOIN_GAP_MS) {
      continue;
    }
    if (best === null || meeting.endAt > best.endAt) {
      best = meeting;
    }
  }
  return best;
};
