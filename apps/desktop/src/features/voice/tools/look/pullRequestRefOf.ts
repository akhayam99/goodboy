import type { SessionId } from '@goodboy/types';
import { pullRequestReadOf } from '../../../commands/answers/pullRequestReadOf';
import { shownPullRequestOf } from '../../../commands/resolve/shownPullRequestOf';
import type { LookParams } from './lookParams';

type Params = Omit<LookParams, 'now'> & {
  readonly sessionId: SessionId;
};

export const pullRequestRefOf = ({ state, handles, sessionId }: Params) => {
  const read = pullRequestReadOf({ state, sessionId });
  if (read === null) {
    return null;
  }
  const found = shownPullRequestOf({ state, sessionId, number: read.number });
  return {
    handle:
      found === null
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
