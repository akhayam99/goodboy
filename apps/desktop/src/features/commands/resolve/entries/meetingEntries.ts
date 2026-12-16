import type { AppStore } from '../../../../store/store';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

export const meetingEntries = ({ state, now }: Params): ReadonlyArray<IndexEntry> =>
  (state.meetingsList ?? []).map(({ meeting }): IndexEntry => ({
    value: meeting.id,
    label: meeting.titleSnapshot,
    secondary: [],
    detail: formatAge({ from: meeting.startAt, now }),
    sessionId: null,
    projectId: null,
    activityAt: meeting.startAt,
  }));
