import type { PullRequestRead } from './prReadOf';

type Params = {
  readonly read: PullRequestRead | null;
  readonly isTaskOpen: boolean | null;
  readonly hasSession: boolean;
};

type StepParams = {
  readonly read: PullRequestRead;
  readonly isTaskOpen: boolean | null;
};

const pullRequestStepOf = ({ read, isTaskOpen }: StepParams): string => {
  if (read.state === 'merged') {
    return isTaskOpen === true ? 'Close the task' : 'Nothing, it shipped';
  }
  if (read.state === 'closed') {
    return 'Nothing, the pull request was closed';
  }
  if (read.checksState === 'failing') {
    return 'Fix the failing checks';
  }
  if (read.reviewDecision === 'changes_requested') {
    return 'Answer the review';
  }
  if (read.checksState === 'running') {
    return 'Wait for the checks';
  }
  if (read.state === 'queued') {
    return 'Wait for the merge queue';
  }
  if (read.state === 'draft') {
    return 'Mark it ready for review';
  }
  return read.state === 'approved' || read.reviewDecision === 'approved'
    ? 'Merge it'
    : 'Get a review';
};

export const nextStepOf = ({ read, isTaskOpen, hasSession }: Params): string => {
  if (read !== null) {
    return pullRequestStepOf({ read, isTaskOpen });
  }
  if (isTaskOpen === false) {
    return 'Nothing, it is done';
  }
  return hasSession ? 'Open a pull request' : 'Start a session on it';
};
