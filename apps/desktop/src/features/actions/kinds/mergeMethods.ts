import type { PrMergeMethod } from '@goodboy/types';
import type { ActionConfirmOption } from '../types';
import { ALL_MERGE_METHODS, type PullRequestFacts } from './pullRequestFacts';

export const MERGE_METHOD_LABEL: Readonly<Record<PrMergeMethod, string>> = {
  squash: 'Squash and merge',
  merge: 'Merge commit',
  rebase: 'Rebase and merge',
};

const mergeMethodDetail = ({
  method,
  facts,
}: {
  readonly method: PrMergeMethod;
  readonly facts: PullRequestFacts;
}): string => {
  const base = facts.pr?.baseBranch ?? 'the base branch';
  const count = facts.commitCount;
  if (method === 'squash') {
    return `One commit on ${base}`;
  }
  if (method === 'merge') {
    return count === null
      ? 'Every commit and a merge commit'
      : `All ${count} commits and a merge commit`;
  }
  return count === null ? `Commits on top of ${base}` : `${count} commits on top of ${base}`;
};

export const mergeOptions = ({
  facts,
}: {
  readonly facts: PullRequestFacts;
}): ReadonlyArray<ActionConfirmOption> =>
  ALL_MERGE_METHODS.map((method) => ({
    id: method,
    label: MERGE_METHOD_LABEL[method],
    detail: mergeMethodDetail({ method, facts }),
    disabledReason: facts.mergeMethods.includes(method)
      ? null
      : (facts.mergeMethodReasons[method] ?? 'Turned off for this repository'),
  }));

export const defaultMergeMethod = ({
  facts,
}: {
  readonly facts: PullRequestFacts;
}): PrMergeMethod => facts.mergeMethods[0] ?? 'squash';

export const isMergeMethod = (value: string | null): value is PrMergeMethod =>
  value === 'squash' || value === 'merge' || value === 'rebase';
