import type { OpenQuestionId, SessionAttentionReason, SessionId } from '@goodboy/types';
import { waitingRankOf } from './waitingRankOf';

export type WaitingItem = Readonly<{
  sessionId: SessionId;
  reason: SessionAttentionReason;
  headline: string;
  title: string;
  since: number | null;
  questionId: OpenQuestionId | null;
}>;

type Params = {
  readonly items: ReadonlyArray<WaitingItem>;
};

export const waitingOf = ({ items }: Params): ReadonlyArray<WaitingItem> =>
  [...items].sort((left, right) => {
    const rank = waitingRankOf({ reason: left.reason }) - waitingRankOf({ reason: right.reason });
    if (rank !== 0) {
      return rank;
    }
    const age = (left.since ?? Number.MAX_SAFE_INTEGER) - (right.since ?? Number.MAX_SAFE_INTEGER);
    return age === 0 ? left.sessionId.localeCompare(right.sessionId) : age;
  });
