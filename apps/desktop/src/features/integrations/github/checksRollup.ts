import { countNoun } from '../../../shared/utils/countNoun';
import type { PrCheckConclusion, PrCheckRun, PrDetail, PullRequestState } from '@goodboy/types';
import type { ChecksSummary } from '../../../shared/components/OverviewRail/ChecksProperty';

export type { ChecksSummary };

export type ChecksGroup = 'failing' | 'running' | 'passed' | 'skipped';

type ChecksGroupRuns = {
  readonly group: ChecksGroup;
  readonly label: string;
  readonly runs: ReadonlyArray<PrCheckRun>;
};

const GROUP_ORDER: ReadonlyArray<ChecksGroup> = ['failing', 'running', 'passed', 'skipped'];

const GROUP_LABEL: Readonly<Record<ChecksGroup, string>> = {
  failing: 'Failing',
  running: 'Running',
  passed: 'Passed',
  skipped: 'Skipped',
};

type GroupParams = {
  readonly conclusion: PrCheckConclusion;
};

export const checkGroupOf = ({ conclusion }: GroupParams): ChecksGroup => {
  switch (conclusion) {
    case 'failure':
    case 'timed_out':
    case 'action_required':
    case 'cancelled':
      return 'failing';
    case 'pending':
    case 'unknown':
      return 'running';
    case 'success':
      return 'passed';
    case 'skipped':
    case 'neutral':
    case 'stale':
      return 'skipped';
    default: {
      const unexpectedConclusion: never = conclusion;
      return unexpectedConclusion;
    }
  }
};

export const isFailingConclusion = ({ conclusion }: GroupParams): boolean =>
  checkGroupOf({ conclusion }) === 'failing';

type Params = {
  readonly checks: ReadonlyArray<PrCheckRun>;
};

export type HeldCheckGroups = ReadonlyMap<string, ChecksGroup>;

type GroupsParams = Params & {
  readonly held?: HeldCheckGroups | null;
};

export const checksGroupsOf = ({ checks, held }: GroupsParams): ReadonlyArray<ChecksGroupRuns> =>
  GROUP_ORDER.map((group) => ({
    group,
    label: GROUP_LABEL[group],
    runs: checks.filter(
      (check) =>
        (held?.get(check.name) ?? checkGroupOf({ conclusion: check.conclusion })) === group,
    ),
  })).filter((entry) => entry.runs.length > 0);

export type ChecksCounts = {
  readonly failing: number;
  readonly running: number;
  readonly passed: number;
  readonly skipped: number;
};

export const checksCountsOf = ({ checks }: Params): ChecksCounts => {
  const sizeOf = (group: ChecksGroup): number =>
    checks.filter((check) => checkGroupOf({ conclusion: check.conclusion }) === group).length;
  return {
    failing: sizeOf('failing'),
    running: sizeOf('running'),
    passed: sizeOf('passed'),
    skipped: sizeOf('skipped'),
  };
};

type RunsParams = {
  readonly pr: PullRequestState | null;
  readonly detail: PrDetail | null;
};

export const checksRunsOf = ({ pr, detail }: RunsParams): ReadonlyArray<PrCheckRun> | null => {
  if (pr === null || pr.checksUnknown === true) {
    return null;
  }
  const matched = detail !== null && detail.prNumber === pr.number ? detail : null;
  if (matched === null || (matched.checksRead ?? 'ok') !== 'ok') {
    return null;
  }
  return matched.checks;
};

type WordParams = {
  readonly runs: ReadonlyArray<PrCheckRun> | null;
};

type ChecksHeadline = {
  readonly count: number;
  readonly state: 'failing' | 'running' | 'passed' | 'skipped';
};

const checksHeadlineOf = ({ runs }: WordParams): ChecksHeadline | null => {
  const counts = checksCountsOf({ checks: runs ?? [] });
  const state = (['failing', 'running', 'passed', 'skipped'] as const).find(
    (candidate) => counts[candidate] > 0,
  );
  return state === undefined ? null : { count: counts[state], state };
};

export const checksWordOf = ({ runs }: WordParams): string | null => {
  const headline = checksHeadlineOf({ runs });
  return headline === null ? null : `${headline.count} ${headline.state}`;
};

export const checksLineOf = ({ runs }: WordParams): string | null => {
  const headline = checksHeadlineOf({ runs });
  return headline === null
    ? null
    : `${countNoun({ count: headline.count, one: 'check' })} ${headline.state}`;
};

export const checksSummaryOf = ({ runs }: WordParams): ChecksSummary | null => {
  if (runs === null || runs.length === 0) {
    return null;
  }
  const counts = checksCountsOf({ checks: runs });
  const passed = counts.passed + counts.skipped;
  const failing = checksGroupsOf({ checks: runs }).find((group) => group.group === 'failing');
  return {
    total: runs.length,
    passed,
    failing: counts.failing,
    running: counts.running,
    line: `${passed} of ${runs.length} passed`,
    failingNames: failing?.runs.map((run) => run.name) ?? [],
  };
};
