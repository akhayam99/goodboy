import type { PrMergeMethod } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import type { ActionConfirmOption } from '../types';
import { mergeMethodMemory } from './mergeMethodMemory';
import { ALL_MERGE_METHODS, type PullRequestFacts } from './pullRequestFacts';

export const MERGE_METHOD_LABEL: Readonly<Record<PrMergeMethod, string>> = {
  squash: 'Squash and merge',
  merge: 'Merge with a merge commit',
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
  const commits = count === null ? 'All commits' : countNoun({ count, one: 'commit' });
  switch (method) {
    case 'squash':
      return `${commits} become${count === 1 ? 's' : ''} one commit on ${base}`;
    case 'merge':
      return `${commits} stay${count === 1 ? 's' : ''}, and one more joins`;
    case 'rebase':
      return `${commits} go${count === 1 ? 'es' : ''} on top of ${base}`;
    default: {
      const unexpected: never = method;
      return unexpected;
    }
  }
};

type RememberedParams = FactsParams & {
  readonly method: PrMergeMethod;
};

const isLastChoice = ({ facts, method }: RememberedParams): boolean =>
  mergeMethodMemory.read({ url: facts.pr?.url ?? null }) === method;

export const mergeOptions = ({ facts }: FactsParams): ReadonlyArray<ActionConfirmOption> =>
  ALL_MERGE_METHODS.map((method) => ({
    id: method,
    label: MERGE_METHOD_LABEL[method],
    detail: `${mergeMethodDetail({ method, facts })}${isLastChoice({ facts, method }) ? '. Your last choice' : ''}`,
    disabledReason: facts.mergeMethods.includes(method)
      ? null
      : (facts.mergeMethodReasons[method] ?? 'Turned off for this repository'),
  }));

export const defaultMergeMethod = ({ facts }: FactsParams): PrMergeMethod => {
  const last = mergeMethodMemory.read({ url: facts.pr?.url ?? null });
  return last !== null && facts.mergeMethods.includes(last)
    ? last
    : (facts.mergeMethods[0] ?? 'squash');
};

type ChoiceParams = FactsParams & {
  readonly choice: string | null;
};

export const mergeMethodOf = ({ choice, facts }: ChoiceParams): PrMergeMethod =>
  ALL_MERGE_METHODS.find((method) => method === choice) ?? defaultMergeMethod({ facts });
