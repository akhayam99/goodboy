import type { SessionId } from '@goodboy/types';
import { sessionPullRequestsOf } from '../../../commands/resolve/sessionPullRequestsOf';
import type { PullRequestRef } from '../../../commands/resolvedArgs';
import type { AppStore } from '../../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly pullRequest: PullRequestRef;
};

export const pullRequestOwnerOf = ({ state, pullRequest }: Params): SessionId | null => {
  for (const session of state.sessions) {
    if (session.deletedAt != null) {
      continue;
    }
    const isOwner = sessionPullRequestsOf({ state, sessionId: session.id }).some(
      (pr) => pr.repo === pullRequest.repo && pr.number === pullRequest.number,
    );
    if (isOwner) {
      return session.id;
    }
  }
  return null;
};
