import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { mountInFrontOf } from './mountInFrontOf';
import { sessionPullRequestsOf, type SessionPullRequest } from './sessionPullRequestsOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly number: number;
};

export const shownPullRequestOf = ({
  state,
  sessionId,
  number,
}: Params): SessionPullRequest | null => {
  const same = sessionPullRequestsOf({ state, sessionId }).filter((pr) => pr.number === number);
  const activeId = mountInFrontOf({ state, sessionId });
  return (
    same.find((pr) => pr.mountId === activeId || pr.mountId === null) ??
    (same.length === 1 ? (same[0] ?? null) : null)
  );
};
