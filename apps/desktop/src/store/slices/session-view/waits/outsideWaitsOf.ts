import type { SessionId } from '@goodboy/types';
import { isSlackDraftWaiting } from '../../../../features/integrations/slack/isSlackDraftWaiting';
import type { AppState } from '../../../types';
import { waitingLendsOf } from '../../browser-lend/waitingLendsOf';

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
  const drafts = (state.sessionSlackDrafts?.[sessionId] ?? []).filter((draft) =>
    isSlackDraftWaiting({ draft }),
  );
  const times = drafts
    .map((draft) => Date.parse(draft.createdAt))
    .filter((time) => !Number.isNaN(time));
  const waiting = waitingLendsOf({ lends: state.browserLends?.[sessionId] });
  return {
    hasSlackReplyWaiting: drafts.length > 0,
    slackReplySince: times.length === 0 ? null : Math.min(...times),
    hasBrowserAsk: waiting.length > 0,
    browserAskSince: waiting[0]?.ask?.askedAt ?? null,
  };
};
