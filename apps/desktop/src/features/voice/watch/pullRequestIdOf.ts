import type { PullRequestRef } from '../../commands/resolvedArgs';

type Params = {
  readonly pullRequest: PullRequestRef;
};

export const pullRequestIdOf = ({ pullRequest }: Params): string =>
  `${pullRequest.repo}#${pullRequest.number}`;
