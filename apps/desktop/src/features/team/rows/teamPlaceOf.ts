import type { TeamMark } from '@goodboy/types';
import { newestMessageOf } from './newestMessageOf';
import { teamAgeOf } from './teamAgeOf';
import { TEAM_DAYS } from './TEAM_DAYS';
import type {
  TeamPlace,
  TeamReason,
  TeamThreadMarks,
  TeamThreadView,
  TeamWhy,
} from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
  readonly marks: Pick<TeamThreadMarks, 'done' | 'later'>;
  readonly reason: TeamReason | null;
  readonly touchTs: string | null;
  readonly readUpToTs: string;
  readonly now: number;
};

type Placed = {
  readonly place: TeamPlace;
  readonly why: TeamWhy | null;
  readonly reasonTs: string | null;
};

type LaterParams = Pick<Params, 'thread' | 'touchTs' | 'now'> & {
  readonly later: TeamMark;
};

type ReasonParams = Omit<Params, 'thread' | 'reason'> & {
  readonly reason: TeamReason;
};

const IN_CHANNEL: Placed = { place: 'channel', why: null, reasonTs: null };

const placeOfLater = ({ thread, later, touchTs, now }: LaterParams): Placed | null => {
  const someone = newestMessageOf({
    thread,
    isWanted: ({ message }) => message.author === 'person' && message.ts > later.lastTs,
  });
  const isWaiting = later.until !== null && later.until > now;
  if (isWaiting && someone === null) {
    return { place: 'later', why: null, reasonTs: null };
  }
  if (touchTs !== null && touchTs > later.lastTs) {
    return null;
  }
  return { place: 'forYou', why: 'back', reasonTs: someone?.ts ?? later.lastTs };
};

const isReasonStanding = ({ reason, marks, touchTs, readUpToTs, now }: ReasonParams): boolean => {
  const { ts } = reason.message;
  const age = teamAgeOf({ ts, now });
  const isRead = ts <= readUpToTs;
  return (
    age < TEAM_DAYS.forgottenAfterMs &&
    (marks.done === null || ts > marks.done.lastTs) &&
    (touchTs === null || ts > touchTs) &&
    !(isRead && age >= TEAM_DAYS.quietAfterMs)
  );
};

export const teamPlaceOf = ({
  thread,
  marks,
  reason,
  touchTs,
  readUpToTs,
  now,
}: Params): Placed => {
  const later =
    marks.later === null ? null : placeOfLater({ thread, later: marks.later, touchTs, now });
  if (later !== null) {
    return later;
  }
  if (reason === null || !isReasonStanding({ reason, marks, touchTs, readUpToTs, now })) {
    return IN_CHANNEL;
  }
  return { place: 'forYou', why: reason.why, reasonTs: reason.message.ts };
};
