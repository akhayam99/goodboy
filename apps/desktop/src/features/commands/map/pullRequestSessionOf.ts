import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { sessionPullRequestsOf, type SessionPullRequest } from '../resolve/sessionPullRequestsOf';
import type { PullRequestRef } from '../resolvedArgs';

type Params = {
  readonly state: AppStore;
  readonly pr: PullRequestRef;
};

export type PullRequestHolder = {
  readonly sessionId: SessionId;
  readonly found: SessionPullRequest;
};

export const pullRequestSessionOf = ({ state, pr }: Params): PullRequestHolder | null => {
  for (const session of state.sessions) {
    if (session.deletedAt != null) {
      continue;
    }
    const found = sessionPullRequestsOf({ state, sessionId: session.id }).find(
      (candidate) => candidate.repo === pr.repo && candidate.number === pr.number,
    );
    if (found !== undefined) {
      return { sessionId: session.id, found };
    }
  }
  return null;
};
