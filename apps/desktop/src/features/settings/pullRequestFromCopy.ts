import { PULL_REQUEST_FROM_VALUES, type PullRequestFrom } from '@goodboy/core/auto';

export const PULL_REQUEST_FROM_LABEL = 'Open one by itself';

export const PULL_REQUEST_FROM_HELP = 'Whether a run opens its pull request without asking you.';

type LabelParams = {
  readonly value: PullRequestFrom;
};

export const pullRequestFromLabelOf = ({ value }: LabelParams): string =>
  value === 'never' ? 'Never, ask me' : `From level ${value}`;

export const PULL_REQUEST_FROM_OPTIONS = PULL_REQUEST_FROM_VALUES.map((value) => ({
  value,
  label: pullRequestFromLabelOf({ value }),
}));
