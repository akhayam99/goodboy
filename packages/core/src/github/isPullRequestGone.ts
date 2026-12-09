import { classifyGhFailure } from './classifyGhFailure';

export const GH_PULL_REQUEST_GONE_MARKERS: ReadonlyArray<string> = [
  'could not resolve to a pullrequest',
  'no pull requests found',
  'pull request not found',
];

type Params = {
  readonly stderr: string;
};

export const isPullRequestGone = ({ stderr }: Params): boolean => {
  if (classifyGhFailure({ stderr }) !== 'failed') {
    return false;
  }
  const haystack = stderr.toLowerCase();
  return GH_PULL_REQUEST_GONE_MARKERS.some((marker) => haystack.includes(marker));
};
