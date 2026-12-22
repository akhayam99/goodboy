import type { SessionId } from '@goodboy/types';
import { pullRequestReadOf } from '../../../commands/answers/pullRequestReadOf';
import { sessionPullRequestsOf } from '../../../commands/resolve/sessionPullRequestsOf';
import type { LookParams } from './lookParams';

type Params = Omit<LookParams, 'now'> & {
  readonly sessionId: SessionId;
};

export const pullRequestRefOf = ({ state, handles, sessionId }: Params) => {
  const read = pullRequestReadOf({ state, sessionId });
  if (read === null) {
    return null;
  }
  const found = sessionPullRequestsOf({ state, sessionId }).find((pr) => pr.number === read.number);
  return {
    handle:
      found === undefined
        ? null
        : handles.handleOf({
            kind: 'pullRequest',
            value: { repo: found.repo, number: found.number },
          }),
    number: read.number,
    state: read.state,
    checks: read.checksState,
  };
};
