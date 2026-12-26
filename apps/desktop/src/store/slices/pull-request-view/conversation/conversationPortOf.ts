import type { PullRequestPort } from '@goodboy/core/review-source';
import { pullRequestPortFor } from '../../review-source/pullRequestPortFor';
import type { ConversationTargetParams, GetFn } from './types';

type Params = ConversationTargetParams & {
  readonly get: GetFn;
};

const NO_HOST = "This pull request isn't linked to a host any more";

export const conversationPortOf = ({ ...params }: Params): PullRequestPort => {
  const port = pullRequestPortFor(params);
  if (port === null) {
    throw new Error(NO_HOST);
  }
  return port;
};
