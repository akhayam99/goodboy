import { isRecord, textOf } from '@goodboy/types/helpers';
import type { LeadPermissionValue } from './permissions';

export type PublishMode = 'push' | 'force';

export type DelegatePublish = Readonly<{
  mode: PublishMode;
  reviewerReportId: string | null;
}>;

export type PublishState =
  'pushing' | 'awaiting_confirm' | 'pushed' | 'declined' | 'failed' | 'put_back';

export type ResultPublish = Readonly<{
  mode: PublishMode;
  state: PublishState;
  branch: string | null;
  sha: string | null;
  leaseSha: string | null;
  backupRef: string | null;
  message: string | null;
  isRetryable: boolean;
  isConfirmed: boolean;
  startedAt: number | null;
  tries: number;
  reviewerReportId: string | null;
  differingFiles: number | null;
  unseenCommits: number | null;
  rule?: string | null;
}>;

export const PUBLISH_MAX_TRIES = 2;

export const HOOK_FAILED_TITLE = "The project's pre-push hook failed";

const NOT_A_HOOK_FAILURE: ReadonlyArray<string> = [
  '[rejected]',
  '[remote rejected]',
  'stale info',
  'fatal:',
  'Permission denied',
  'Authentication failed',
  'Could not resolve',
  'unable to access',
];

type OutputParams = {
  readonly output: string;
};

export const isPrePushHookFailureOf = ({ output }: OutputParams): boolean =>
  output.includes('failed to push some refs') &&
  !NOT_A_HOOK_FAILURE.some((marker) => output.includes(marker));

type HookParams = {
  readonly publish: ResultPublish | undefined;
};

export const isHookFailureOf = ({ publish }: HookParams): boolean =>
  publish !== undefined &&
  publish.state === 'failed' &&
  publish.message !== null &&
  publish.message.startsWith(HOOK_FAILED_TITLE);

type RawParams = {
  readonly value: unknown;
};

export const parseDelegatePublish = ({ value }: RawParams): DelegatePublish | null | 'invalid' => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (value === 'push' || value === 'force') {
    return { mode: value, reviewerReportId: null };
  }
  if (!isRecord(value) || (value['mode'] !== 'push' && value['mode'] !== 'force')) {
    return 'invalid';
  }
  return {
    mode: value['mode'],
    reviewerReportId: textOf({ value: value['reviewer'] }),
  };
};

type RequestParams = {
  readonly request: unknown;
};

export const publishOfRequest = ({ request }: RequestParams): DelegatePublish | null => {
  if (!isRecord(request)) {
    return null;
  }
  const publish = request['publish'];
  if (!isRecord(publish) || (publish['mode'] !== 'push' && publish['mode'] !== 'force')) {
    return null;
  }
  return {
    mode: publish['mode'],
    reviewerReportId: textOf({ value: publish['reviewerReportId'] }),
  };
};

type GateParams = {
  readonly outcome: string;
  readonly exit: string;
  readonly completion: string;
  readonly checksVerdict: 'green' | 'red' | 'not_checked' | null;
};

export type PublishGate = Readonly<{ kind: 'go' }> | Readonly<{ kind: 'held'; message: string }>;

export const CHECKS_RED_HOLD = 'the checks are red';

type AskedParams = {
  readonly mode: PublishMode;
  readonly push: LeadPermissionValue<'push'>;
  readonly forcePush: LeadPermissionValue<'forcePush'>;
  readonly isOwnBranch: boolean;
};

export const isPublishAskedOf = ({ mode, push, forcePush, isOwnBranch }: AskedParams): boolean => {
  if (mode === 'force') {
    return forcePush === 'ask' || !isOwnBranch;
  }
  return push === 'ask';
};

export const publishGateOf = ({
  outcome,
  exit,
  completion,
  checksVerdict,
}: GateParams): PublishGate => {
  if (outcome !== 'completed' || exit !== 'ok' || completion !== 'done') {
    return { kind: 'held', message: 'the agent did not finish its work' };
  }
  if (checksVerdict === 'red') {
    return { kind: 'held', message: CHECKS_RED_HOLD };
  }
  return { kind: 'go' };
};

type PublishTextParams = {
  readonly publish: ResultPublish;
  readonly reader?: 'user' | 'lead';
};

type ShaParams = {
  readonly sha: string | null;
};

const shortOf = ({ sha }: ShaParams): string =>
  sha === null ? 'the checked commit' : sha.slice(0, 7);

type BranchParams = {
  readonly branch: string | null;
};

const nameOf = ({ branch }: BranchParams): string => (branch === null ? 'the branch' : branch);

type FactsParams = {
  readonly publish: ResultPublish;
};

export const publishFactsOf = ({ publish }: FactsParams): ReadonlyArray<string> => {
  const facts: Array<string> = [];
  const files = publish.differingFiles;
  if (files !== null && files > 0) {
    facts.push(`${files} ${files === 1 ? 'file differs' : 'files differ'} from the start`);
  }
  const commits = publish.unseenCommits;
  if (commits !== null && commits > 0) {
    facts.push(
      `${commits} ${commits === 1 ? 'commit' : 'commits'} on origin ${commits === 1 ? 'is' : 'are'} not in this branch`,
    );
  }
  const { rule } = publish;
  if (rule !== undefined && rule !== null) {
    facts.push(rule);
  }
  return facts;
};

const differText = ({ publish }: FactsParams): string => {
  const facts = publishFactsOf({ publish });
  return facts.length === 0 ? '' : `. ${facts.join(', ')}`;
};

export const publishTextOf = ({ publish, reader = 'user' }: PublishTextParams): string => {
  const branch = nameOf({ branch: publish.branch });
  const short = shortOf({ sha: publish.sha });
  const who = reader === 'lead' ? 'the user' : 'you';
  switch (publish.state) {
    case 'pushing':
      return `Pushing ${branch} at ${short}`;
    case 'awaiting_confirm':
      return publish.mode === 'force'
        ? `Waiting for ${who} to confirm the force push of ${branch}${differText({ publish })}`
        : `Waiting for ${who} to confirm the push of ${branch} at ${short}${differText({ publish })}`;
    case 'pushed':
      if (publish.mode === 'push') {
        return `Pushed ${branch} at ${short}`;
      }
      return publish.backupRef === null
        ? `Force pushed ${branch} at ${short}, it wasn't on origin before`
        : `Force pushed ${branch} at ${short}, the earlier origin version is kept as a backup`;
    case 'declined':
      return `Not pushed: ${who} declined the push of ${branch}`;
    case 'put_back':
      return publish.message === null
        ? `Force push undone: origin has ${branch} as it was before the agent started`
        : `Force push undone: origin has ${branch} as it was before the agent started. ${publish.message}`;
    case 'failed':
      return `Not pushed: ${publish.message ?? 'the push did not finish'}`;
    default: {
      const exhaustive: never = publish.state;
      return exhaustive;
    }
  }
};

type CanParams = {
  readonly publish: ResultPublish;
};

export const canRetryPublish = ({ publish }: CanParams): boolean =>
  publish.state === 'failed' && publish.isRetryable && publish.tries < PUBLISH_MAX_TRIES;

export type InterruptedParams = {
  readonly publish: ResultPublish;
  readonly launchStartMs: number | null;
};

export const INTERRUPTED_PUSH_MESSAGE =
  'The app closed during the push. Retry the push to check the branch online';

export const isPushInterrupted = ({ publish, launchStartMs }: InterruptedParams): boolean =>
  publish.state === 'pushing' &&
  launchStartMs !== null &&
  publish.startedAt !== null &&
  publish.startedAt < launchStartMs;

export const readInterruptedPush = ({
  publish,
  launchStartMs,
}: InterruptedParams): ResultPublish =>
  isPushInterrupted({ publish, launchStartMs })
    ? {
        ...publish,
        state: 'failed',
        message: INTERRUPTED_PUSH_MESSAGE,
        isRetryable: true,
      }
    : publish;

export const canPutBackPublish = ({ publish }: CanParams): boolean =>
  publish.state === 'pushed' &&
  publish.mode === 'force' &&
  publish.backupRef !== null &&
  publish.leaseSha !== null &&
  publish.sha !== null &&
  publish.branch !== null;

const STATES: ReadonlyArray<PublishState> = [
  'pushing',
  'awaiting_confirm',
  'pushed',
  'declined',
  'failed',
  'put_back',
];

type ResultParams = {
  readonly result: unknown;
};

export const publishOfResult = ({ result }: ResultParams): ResultPublish | null => {
  if (!isRecord(result) || !isRecord(result['verified'])) {
    return null;
  }
  const raw = result['verified']['publish'];
  if (!isRecord(raw)) {
    return null;
  }
  const state = STATES.find((candidate) => candidate === raw['state']);
  const mode = raw['mode'];
  if (state === undefined || (mode !== 'push' && mode !== 'force')) {
    return null;
  }
  const tries = raw['tries'];
  const startedAt = raw['startedAt'];
  const rule = textOf({ value: raw['rule'] });
  return {
    mode,
    state,
    branch: textOf({ value: raw['branch'] }),
    sha: textOf({ value: raw['sha'] }),
    leaseSha: typeof raw['leaseSha'] === 'string' ? raw['leaseSha'] : null,
    backupRef: textOf({ value: raw['backupRef'] }),
    message: textOf({ value: raw['message'] }),
    isRetryable: raw['isRetryable'] === true,
    isConfirmed: raw['isConfirmed'] === true,
    startedAt: typeof startedAt === 'number' && Number.isFinite(startedAt) ? startedAt : null,
    tries: typeof tries === 'number' && Number.isInteger(tries) ? tries : 0,
    reviewerReportId: textOf({ value: raw['reviewerReportId'] }),
    differingFiles:
      typeof raw['differingFiles'] === 'number' && Number.isInteger(raw['differingFiles'])
        ? raw['differingFiles']
        : null,
    unseenCommits:
      typeof raw['unseenCommits'] === 'number' && Number.isInteger(raw['unseenCommits'])
        ? raw['unseenCommits']
        : null,
    ...(rule !== null && { rule }),
  };
};
