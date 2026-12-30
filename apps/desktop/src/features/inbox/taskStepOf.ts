import type { InboxRecord } from './types';

export type TaskStep = 'in-progress' | 'in-review' | 'to-do' | 'done';

export const TASK_STEP_RANK = {
  'in-progress': 0,
  'in-review': 1,
  'to-do': 2,
  done: 3,
} satisfies Record<TaskStep, number>;

type Params = {
  readonly record: InboxRecord;
};

const REVIEW_WORD = /\breview\b/i;

const isDraftRequest = ({ record }: Params): boolean => {
  const { payload } = record;
  if (payload.provider === 'github' && payload.kind === 'pr') {
    return payload.pr.isDraft;
  }
  if (payload.provider === 'gitlab' && payload.kind === 'mr') {
    return payload.mr.draft;
  }
  return payload.provider === 'bitbucket' && payload.pullRequest.requestState === 'draft';
};

export const taskStepOf = ({ record }: Params): TaskStep => {
  if (record.state === 'done') {
    return 'done';
  }
  if (record.kind === 'pr' || record.kind === 'mr') {
    return isDraftRequest({ record }) ? 'in-progress' : 'in-review';
  }
  if (record.state !== 'active') {
    return 'to-do';
  }
  return REVIEW_WORD.test(record.stateLabel) ? 'in-review' : 'in-progress';
};
