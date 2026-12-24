import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../types';
import { pendingAsksOf } from '../../browser-lend/pendingAsksOf';

export type OutsideWaitsState = Partial<Pick<AppState, 'sessionSlackDrafts' | 'browserLends'>>;

export type OutsideWaits = Readonly<{
  hasSlackReplyWaiting: boolean;
  slackReplySince: number | null;
  hasBrowserAsk: boolean;
  browserAskSince: number | null;
}>;

type Params = {
  readonly state: OutsideWaitsState;
  readonly sessionId: SessionId;
};

export const outsideWaitsOf = ({ state, sessionId }: Params): OutsideWaits => {
  const drafts = (state.sessionSlackDrafts?.[sessionId] ?? []).filter(
    (draft) => draft.status === 'pending',
  );
  const times = drafts
    .map((draft) => Date.parse(draft.createdAt))
    .filter((time) => !Number.isNaN(time));
  const asks = pendingAsksOf({ lends: state.browserLends?.[sessionId] });
  return {
    hasSlackReplyWaiting: drafts.length > 0,
    slackReplySince: times.length === 0 ? null : Math.min(...times),
    hasBrowserAsk: asks.length > 0,
    browserAskSince: asks[0]?.ask.askedAt ?? null,
  };
};
