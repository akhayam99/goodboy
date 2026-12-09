import type { AutoLevel } from './level';

export const PULL_REQUEST_FROM_VALUES = [1, 2, 3, 4, 5, 'never'] as const;

export type PullRequestFrom = (typeof PULL_REQUEST_FROM_VALUES)[number];

export const DEFAULT_PULL_REQUEST_FROM: PullRequestFrom = 3;

export const FAIL_CLOSED_PULL_REQUEST_FROM: PullRequestFrom = 'never';

export type PullRequestRow = 'ask' | 'allow';

type RawParams = {
  readonly raw: string | null;
};

const pullRequestValueOf = ({ raw }: RawParams): unknown => {
  if (raw === null || raw === '') {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const parsePullRequestFrom = ({ raw }: RawParams): PullRequestFrom =>
  PULL_REQUEST_FROM_VALUES.find((candidate) => candidate === pullRequestValueOf({ raw })) ??
  DEFAULT_PULL_REQUEST_FROM;

type RowParams = {
  readonly level: AutoLevel;
  readonly from: PullRequestFrom;
  readonly isAsked: boolean;
};

export const pullRequestRowOf = ({ level, from, isAsked }: RowParams): PullRequestRow => {
  if (isAsked) {
    return 'allow';
  }
  return from !== 'never' && level >= from ? 'allow' : 'ask';
};

type LineParams = {
  readonly level: AutoLevel;
  readonly from: PullRequestFrom;
};

export const pullRequestLineOf = ({ level, from }: LineParams): string =>
  pullRequestRowOf({ level, from, isAsked: false }) === 'allow'
    ? 'Opens a pull request by itself.'
    : 'Asks before it opens a pull request.';
