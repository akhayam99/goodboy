import { listMeetingsInRange, listMeetingTextFacts } from '@goodboy/db/meetings';
import type { Meeting } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { callFamilyOf } from '../../meetings/merge/callFamilyOf';
import { REJOIN_GAP_MS } from '../../meetings/merge/rejoinLimits';
import { rejoinMeetingOf } from '../../meetings/merge/rejoinMeetingOf';
import type { ChipCall } from './callChipTypes';

type Params = {
  readonly call: ChipCall;
  readonly now: number;
};

export const findRejoinMeeting = async ({ call, now }: Params): Promise<Meeting | null> => {
  const family = callFamilyOf({ meeting: call.key });
  if (family === null) {
    return null;
  }
  const recent = await listMeetingsInRange({
    db: tauriDatabase,
    from: now - REJOIN_GAP_MS - 1,
    to: now + 1,
  });
  const facts = await listMeetingTextFacts({ db: tauriDatabase });
  const heard = recent.filter((meeting) =>
    facts.some((fact) => fact.meetingId === meeting.id && fact.segmentCount > 0),
  );
  return rejoinMeetingOf({
    family,
    now,
    recent: heard,
    liveIds: facts.filter((fact) => fact.isLive).map((fact) => fact.meetingId),
  });
};
