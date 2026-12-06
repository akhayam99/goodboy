import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import { pullRequestNumberLabel } from '../../../features/branch/pullRequestNumberLabel';
import { NAMES } from '../../../shared/utils/names';

export type PullRequestTab = {
  readonly label: string;
  readonly ariaLabel?: string;
  readonly tooltip?: string;
};

type Params = {
  readonly host: PullRequestHost;
  readonly pr: PullRequestState | null;
};

type Remembered = {
  readonly host: PullRequestHost;
  readonly tab: PullRequestTab;
};

const NO_PULL_REQUEST: PullRequestTab = { label: NAMES.pullRequest };

const REMEMBERED = new WeakMap<PullRequestState, Remembered>();

export const pullRequestTabOf = ({ host, pr }: Params): PullRequestTab => {
  if (pr === null) {
    return NO_PULL_REQUEST;
  }
  const remembered = REMEMBERED.get(pr);
  if (remembered !== undefined && remembered.host === host) {
    return remembered.tab;
  }
  const number = pullRequestNumberLabel({ host, number: pr.number });
  const tab: PullRequestTab = {
    label: number,
    ariaLabel: `${NAMES.pullRequest} ${number}: ${pr.title}`,
    tooltip: `${number} ${pr.title}`,
  };
  REMEMBERED.set(pr, { host, tab });
  return tab;
};
