import { PULL_REQUEST_FROM_VALUES, type PullRequestFrom } from '@goodboy/core/auto';

export const PULL_REQUEST_FROM_LABEL = 'Open pull requests by itself';

export const PULL_REQUEST_FROM_HELP =
  'Under this level the Lead asks before it opens a pull request. Merging is set separately.';

type LabelParams = {
  readonly value: PullRequestFrom;
};

export const pullRequestFromLabelOf = ({ value }: LabelParams): string =>
  value === 'never' ? 'Never, ask me' : `From level ${value}`;

export const PULL_REQUEST_FROM_OPTIONS = PULL_REQUEST_FROM_VALUES.map((value) => ({
  value,
  label: pullRequestFromLabelOf({ value }),
}));
