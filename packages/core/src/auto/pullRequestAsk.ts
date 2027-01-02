import { type PrMergeMethod } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { sha256Hex } from '../slug/sha256';
import { MERGE_REACH_METHODS } from './mergeReach';

type PullRequestAskState =
  'awaiting_confirm' | 'awaiting_push' | 'opening' | 'opened' | 'declined' | 'failed';

const MERGE_ASK_STATES = [
  'asked',
  'turning_on',
  'on',
  'turning_off',
  'declined',
  'off',
  'ended',
] as const;

export type ResultMergeAsk = Readonly<{
  state: (typeof MERGE_ASK_STATES)[number];
  method: PrMergeMethod;
  sha: string;
  startedAt?: number;
  enabledAt?: string;
  rule?: string;
}>;

export type ResultPullRequest = Readonly<{
  state: PullRequestAskState;
  mountId: string;
  grantId: string | null;
  textVersion: string;
  title: string | null;
  body: string | null;
  number: number | null;
  url: string | null;
  message: string | null;
  startedAt: number | null;
  rule?: string;
  merge?: ResultMergeAsk;
}>;

const STATES: ReadonlyArray<PullRequestAskState> = [
  'awaiting_confirm',
  'awaiting_push',
  'opening',
  'opened',
  'declined',
  'failed',
];

type VersionParams = {
  readonly attemptId: string;
  readonly title: string | null;
  readonly body: string | null;
};

export const pullRequestTextVersionOf = ({ attemptId, title, body }: VersionParams): string =>
  `${attemptId}:${sha256Hex(JSON.stringify([title, body])).slice(0, 16)}`;

type ValueParams = {
  readonly value: unknown;
};

const exactTextOf = ({ value }: ValueParams): string | null =>
  typeof value === 'string' ? value : null;

const finiteOf = ({ value }: ValueParams): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const mergeAskOf = ({ value }: ValueParams): ResultMergeAsk | null => {
  if (!isRecord(value)) {
    return null;
  }
  const state = MERGE_ASK_STATES.find((candidate) => candidate === value['state']);
  const method = MERGE_REACH_METHODS.find((candidate) => candidate === value['method']);
  const sha = exactTextOf({ value: value['sha'] });
  if (state === undefined || method === undefined || sha === null) {
    return null;
  }
  const startedAt = finiteOf({ value: value['startedAt'] });
  const enabledAt = exactTextOf({ value: value['enabledAt'] });
  const rule = exactTextOf({ value: value['rule'] });
  return {
    state,
    method,
    sha,
    ...(startedAt !== null && { startedAt }),
    ...(enabledAt !== null && { enabledAt }),
    ...(rule !== null && { rule }),
  };
};

type ResultParams = {
  readonly result: unknown;
};

export const pullRequestOfResult = ({ result }: ResultParams): ResultPullRequest | null => {
  if (!isRecord(result) || !isRecord(result['verified'])) {
    return null;
  }
  const raw = result['verified']['pullRequest'];
  if (!isRecord(raw)) {
    return null;
  }
  const state = STATES.find((candidate) => candidate === raw['state']);
  const mountId = exactTextOf({ value: raw['mountId'] });
  const textVersion = exactTextOf({ value: raw['textVersion'] });
  if (state === undefined || mountId === null || textVersion === null) {
    return null;
  }
  const merge = mergeAskOf({ value: raw['merge'] });
  const rule = exactTextOf({ value: raw['rule'] });
  return {
    state,
    mountId,
    grantId: exactTextOf({ value: raw['grantId'] }),
    textVersion,
    title: exactTextOf({ value: raw['title'] }),
    body: exactTextOf({ value: raw['body'] }),
    number: finiteOf({ value: raw['number'] }),
    url: exactTextOf({ value: raw['url'] }),
    message: exactTextOf({ value: raw['message'] }),
    startedAt: finiteOf({ value: raw['startedAt'] }),
    ...(rule !== null && { rule }),
    ...(merge !== null && { merge }),
  };
};

type TextParams = {
  readonly pullRequest: ResultPullRequest;
};

export const pullRequestAskTextOf = ({ pullRequest }: TextParams): string => {
  const title = pullRequest.title ?? 'the pull request';
  switch (pullRequest.state) {
    case 'awaiting_confirm':
      return `The pull request waits for you to open it: ${title}`;
    case 'awaiting_push':
      return pullRequest.message ?? `The pull request waits for the push of its branch: ${title}`;
    case 'opening':
      return `Opening the pull request: ${title}`;
    case 'opened': {
      const line =
        pullRequest.number === null || pullRequest.url === null
          ? `Pull request is open: ${title}`
          : `Pull request #${pullRequest.number} is open: ${pullRequest.url}`;
      return pullRequest.message === null ? line : `${line} ${pullRequest.message}`;
    }
    case 'declined':
      return `Not opened yet, the text is kept: ${title}`;
    case 'failed':
      return `The pull request was not opened: ${pullRequest.message ?? 'the host did not answer'}`;
    default: {
      const exhaustive: never = pullRequest.state;
      return exhaustive;
    }
  }
};
