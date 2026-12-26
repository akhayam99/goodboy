import type { PrMergeMethod } from '@goodboy/types';
import type { ActionConfirmOption } from '../types';
import { ALL_MERGE_METHODS, type PullRequestFacts } from './pullRequestFacts';

export const MERGE_METHOD_LABEL: Readonly<Record<PrMergeMethod, string>> = {
  squash: 'Squash and merge',
  merge: 'Merge commit',
  rebase: 'Rebase and merge',
};

type FactsParams = {
  readonly facts: PullRequestFacts;
};

type DetailParams = FactsParams & {
  readonly method: PrMergeMethod;
};

const mergeMethodDetail = ({ method, facts }: DetailParams): string => {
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

export const mergeOptions = ({ facts }: FactsParams): ReadonlyArray<ActionConfirmOption> =>
  ALL_MERGE_METHODS.map((method) => ({
    id: method,
    label: MERGE_METHOD_LABEL[method],
    detail: mergeMethodDetail({ method, facts }),
    disabledReason: facts.mergeMethods.includes(method)
      ? null
      : (facts.mergeMethodReasons[method] ?? 'Turned off for this repository'),
  }));

export const defaultMergeMethod = ({ facts }: FactsParams): PrMergeMethod =>
  facts.mergeMethods[0] ?? 'squash';

type ChoiceParams = FactsParams & {
  readonly choice: string | null;
};

export const mergeMethodOf = ({ choice, facts }: ChoiceParams): PrMergeMethod =>
  ALL_MERGE_METHODS.find((method) => method === choice) ?? defaultMergeMethod({ facts });
