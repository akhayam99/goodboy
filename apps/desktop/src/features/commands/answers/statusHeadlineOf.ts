import type { SessionStage } from '@goodboy/types';
import type { InboxRecord } from '../../inbox/types';
import type { PullRequestRead } from './prReadOf';

type Params = {
  readonly title: string;
  readonly stage: SessionStage | null;
  readonly read: PullRequestRead | null;
  readonly task: InboxRecord | null;
};

type PhaseParams = Omit<Params, 'title' | 'read'>;

type CountParams = {
  readonly count: number;
  readonly verb: string;
};

type ReadParams = {
  readonly read: PullRequestRead;
};

const STAGE_PHASE: Readonly<Record<SessionStage, string>> = {
  attention: 'waiting on you',
  running: 'running',
  review: 'in review',
  building: 'being built',
  done: 'done',
};

const spokenPhaseOf = ({ stage, task }: PhaseParams): string => {
  if (stage !== null) {
    return STAGE_PHASE[stage];
  }
  if (task === null) {
    return 'open';
  }
  if (task.state === 'done') {
    return 'done';
  }
  return task.state === 'open' ? 'still to do' : task.stateLabel.toLowerCase();
};

const checksWordOf = ({ count, verb }: CountParams): string =>
  `${count} ${count === 1 ? 'check is' : 'checks are'} ${verb}`;

const prStateOf = ({ read }: ReadParams): string => {
  if (read.checksState === 'failing') {
    return read.failingCount === null
      ? 'its pull request is failing checks'
      : checksWordOf({ count: read.failingCount, verb: 'failing' });
  }
  if (read.reviewDecision === 'changes_requested') {
    return 'its pull request has changes requested';
  }
  if (read.checksState === 'running') {
    return read.runningCount === null
      ? 'its checks are still running'
      : checksWordOf({ count: read.runningCount, verb: 'still running' });
  }
  if (read.state === 'queued') {
    return 'its pull request is in the merge queue';
  }
  if (read.state === 'draft') {
    return 'its pull request is a draft';
  }
  if (read.state === 'approved' || read.reviewDecision === 'approved') {
    return 'its pull request is approved';
  }
  return 'its pull request is waiting for review';
};

export const statusHeadlineOf = ({ title, stage, read, task }: Params): string => {
  if (read?.state === 'merged') {
    return task !== null && task.state !== 'done'
      ? `${title} shipped; the task is still open`
      : `${title} shipped`;
  }
  const phase = spokenPhaseOf({ stage, task });
  if (read === null) {
    return `${title} is ${phase}`;
  }
  if (read.state === 'closed') {
    return `${title} is ${phase}; its pull request was closed`;
  }
  return `${title} is ${phase}; ${prStateOf({ read })}`;
};
