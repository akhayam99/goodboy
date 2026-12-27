import { isProviderName, type ProviderName, type WorkspaceId } from '@goodboy/types';
import { WEIGHT_CLASSES } from '@goodboy/types/weights';
import type { Database } from '../client';
import type { AutoDelegationState, AutoOutcome } from './auto-delegations';

export const MODEL_OUTCOME_ROLES = ['implementer', 'tester', 'ci-fixer', 'docs'] as const;

export type ModelOutcomeRole = (typeof MODEL_OUTCOME_ROLES)[number];

const KNOWN_DIFFICULTIES: ReadonlySet<string | null> = new Set(WEIGHT_CLASSES);

export type ModelOutcomeRow = Readonly<{
  role: ModelOutcomeRole;
  provider: ProviderName;
  model: string;
  jobs: number;
  knownDifficultyJobs: number;
  heavyJobs: number;
  checkedJobs: number;
  firstGreenJobs: number;
  completedJobs: number;
  continuedJobs: number;
  unfinishedJobs: number;
  pricedJobs: number;
  pricedGreenJobs: number;
  pricedCostUsd: number;
}>;

export type ModelOutcomes = Readonly<{
  jobs: number;
  verdictJobs: number;
  checkedJobs: number;
  movedJobs: number;
  rows: ReadonlyArray<ModelOutcomeRow>;
}>;

export type ModelOutcomesParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number | null;
};

type DelegationRow = {
  readonly id: string;
  readonly role: string;
  readonly state: AutoDelegationState;
  readonly outcome: AutoOutcome | null;
  readonly retry_of: string | null;
  readonly revise_of: string | null;
  readonly adopted: number;
  readonly created_at: number;
  readonly settled_at: number | null;
  readonly provider: unknown;
  readonly model: unknown;
  readonly failovers: number;
  readonly mount_id: string | null;
  readonly branch: string | null;
  readonly difficulty: string | null;
  readonly replaces: string | null;
  readonly continued_from: string | null;
  readonly verdict: string | null;
  readonly changed_files: number | null;
  readonly changed_lines: number | null;
  readonly cost_usd: number | null;
  readonly attempts: number;
  readonly runs: number;
  readonly started_at: number | null;
  readonly ended_at: number | null;
};

type SelectDelegationsParams = Pick<ModelOutcomesParams, 'db' | 'workspaceId'>;

const selectDelegations = ({ db, workspaceId }: SelectDelegationsParams) =>
  db.select<DelegationRow>(
    `SELECT d.id, d.role, d.state, d.outcome, d.retry_of, d.revise_of, d.adopted,
            d.created_at, d.settled_at,
            json_extract(d.routing_json, '$.provider') AS provider,
            json_extract(d.routing_json, '$.model') AS model,
            COALESCE(json_array_length(d.routing_json, '$.failovers'), 0) AS failovers,
            json_extract(d.target_json, '$.mountId') AS mount_id,
            json_extract(d.target_json, '$.branch') AS branch,
            json_extract(d.request_json, '$.difficulty') AS difficulty,
            json_extract(d.request_json, '$.replaces') AS replaces,
            json_extract(d.request_json, '$.continueWith.from') AS continued_from,
            json_extract(d.result_json, '$.verified.checksRun.verdict') AS verdict,
            json_extract(d.result_json, '$.verified.changedTotals.files') AS changed_files,
            json_extract(d.result_json, '$.verified.changedLines') AS changed_lines,
            json_extract(d.result_json, '$.cost.usd') AS cost_usd,
            COALESCE(a.attempts, 0) AS attempts,
            COALESCE(a.runs, 0) AS runs,
            a.started_at, a.ended_at
       FROM auto_delegations d
       JOIN auto_trees t ON t.id = d.tree_id
       JOIN sessions s ON s.id = t.session_id
       LEFT JOIN (
         SELECT delegation_id, COUNT(*) AS attempts, COUNT(run_id) AS runs,
                MIN(started_at) AS started_at, MAX(ended_at) AS ended_at
           FROM auto_attempts
          GROUP BY delegation_id
       ) a ON a.delegation_id = d.id
      WHERE s.workspace_id = ?`,
    [workspaceId],
  );

type RowParams = {
  readonly row: DelegationRow;
};

type ChainParams = {
  readonly chain: ReadonlyArray<DelegationRow>;
};

const UNFINISHED_OUTCOMES: ReadonlySet<string> = new Set(['failed', 'blocked', 'timed_out']);

const hasRun = ({ row }: RowParams): boolean => row.runs > 0 || row.outcome === 'completed';

const hasVerdict = ({ row }: RowParams): boolean =>
  row.verdict === 'green' || row.verdict === 'red';

const hasChangedFiles = ({ row }: RowParams): boolean =>
  (row.changed_files ?? 0) > 0 || (row.changed_lines ?? 0) > 0;

const isRoot = ({ row }: RowParams): boolean =>
  row.retry_of === null &&
  row.continued_from === null &&
  row.revise_of === null &&
  row.adopted === 0;

const branchKeyOf = ({ row }: RowParams): string | null =>
  row.mount_id === null || row.branch === null ? null : JSON.stringify([row.mount_id, row.branch]);

type RowsParams = {
  readonly rows: ReadonlyArray<DelegationRow>;
};

type RowGroups = ReadonlyMap<string, ReadonlyArray<DelegationRow>>;

const followersOf = ({ rows }: RowsParams): RowGroups => {
  const followers = new Map<string, Array<DelegationRow>>();
  for (const row of rows) {
    if (row.retry_of === null) {
      continue;
    }
    const group = followers.get(row.retry_of) ?? [];
    group.push(row);
    followers.set(row.retry_of, group);
  }
  return followers;
};

const verdictsOf = ({ rows }: RowsParams): RowGroups => {
  const verdicts = new Map<string, Array<DelegationRow>>();
  for (const row of rows) {
    const key = branchKeyOf({ row });
    if (key === null || !hasVerdict({ row })) {
      continue;
    }
    const group = verdicts.get(key) ?? [];
    group.push(row);
    verdicts.set(key, group);
  }
  return verdicts;
};

type ChainOfParams = RowParams & {
  readonly followers: RowGroups;
};

const chainOf = ({ row, followers }: ChainOfParams): ReadonlyArray<DelegationRow> => {
  const chain = [row];
  for (const member of chain) {
    chain.push(...(followers.get(member.id) ?? []));
  }
  return chain
    .filter((member) => hasRun({ row: member }))
    .sort((left, right) =>
      left.created_at === right.created_at
        ? left.id.localeCompare(right.id)
        : left.created_at - right.created_at,
    );
};

type StartedRedParams = RowParams & {
  readonly verdicts: RowGroups;
};

const hasStartedRed = ({ row, verdicts }: StartedRedParams): boolean => {
  const startedAt = row.started_at;
  if (startedAt === null) {
    return false;
  }
  const last = (verdicts.get(branchKeyOf({ row }) ?? '') ?? []).reduce<DelegationRow | null>(
    (latest, other) => {
      const endedAt = other.ended_at;
      if (other.id === row.id || endedAt === null || endedAt > startedAt) {
        return latest;
      }
      return latest === null || endedAt >= (latest.ended_at ?? 0) ? other : latest;
    },
    null,
  );
  return last?.verdict === 'red';
};

type ChainCost = Readonly<{
  usd: number;
  isGreen: boolean;
}>;

const ownWorkOf = ({ chain }: ChainParams): ReadonlyArray<DelegationRow> => {
  const first = chain[0];
  const nextModel = chain.findIndex(
    (row) => row.provider !== first?.provider || row.model !== first?.model,
  );
  return nextModel === -1 ? chain : chain.slice(0, nextModel);
};

const ownCostOf = ({ chain }: ChainParams): ChainCost | null => {
  const work = ownWorkOf({ chain });
  const isKnown = work.every(
    (row) => row.state === 'settled' && row.attempts === 1 && (row.cost_usd ?? 0) > 0,
  );
  if (!isKnown) {
    return null;
  }
  const verdicts = work.filter((row) => hasVerdict({ row }));
  return {
    usd: work.reduce((sum, row) => sum + (row.cost_usd ?? 0), 0),
    isGreen: verdicts[verdicts.length - 1]?.verdict === 'green',
  };
};

type Job = Readonly<{
  role: ModelOutcomeRole;
  provider: ProviderName;
  model: string;
  difficulty: string | null;
  hasMoved: boolean;
  hasVerdict: boolean;
  isChecked: boolean;
  isFirstGreen: boolean;
  isCompleted: boolean;
  isContinued: boolean;
  isUnfinished: boolean;
  cost: ChainCost | null;
}>;

type JobParams = ChainOfParams & StartedRedParams & Pick<ModelOutcomesParams, 'sinceMs'>;

const jobOf = ({ row, followers, verdicts, sinceMs }: JobParams): Job | null => {
  const role = MODEL_OUTCOME_ROLES.find((candidate) => candidate === row.role);
  if (role === undefined || !isRoot({ row })) {
    return null;
  }
  const chain = chainOf({ row, followers });
  const first = chain[0];
  if (
    first === undefined ||
    first.settled_at === null ||
    first.settled_at < (sinceMs ?? 0) ||
    first.outcome === 'stopped'
  ) {
    return null;
  }
  const { provider, model } = first;
  if (!isProviderName(provider) || typeof model !== 'string' || model === '') {
    return null;
  }
  const isCompleted = first.outcome === 'completed';
  const isChecked =
    isCompleted &&
    hasVerdict({ row: first }) &&
    hasChangedFiles({ row: first }) &&
    first.replaces === null &&
    !hasStartedRed({ row: first, verdicts });
  return {
    role,
    provider,
    model,
    difficulty: first.difficulty,
    hasMoved: chain.some((member) => member.failovers > 0),
    hasVerdict: hasVerdict({ row: first }),
    isChecked,
    isFirstGreen: isChecked && first.verdict === 'green',
    isCompleted,
    isContinued:
      isCompleted && chain.slice(1).some((member) => member.continued_from !== 'auto-message'),
    isUnfinished: UNFINISHED_OUTCOMES.has(first.outcome ?? ''),
    cost: isChecked ? ownCostOf({ chain }) : null,
  };
};

type JobsParams = {
  readonly jobs: ReadonlyArray<Job>;
};

const outcomeRowOf = ({ jobs }: JobsParams): ModelOutcomeRow | null => {
  const first = jobs[0];
  if (first === undefined) {
    return null;
  }
  const costs = jobs.flatMap((job) => (job.cost === null ? [] : [job.cost]));
  return {
    role: first.role,
    provider: first.provider,
    model: first.model,
    jobs: jobs.length,
    knownDifficultyJobs: jobs.filter((job) => KNOWN_DIFFICULTIES.has(job.difficulty)).length,
    heavyJobs: jobs.filter((job) => job.difficulty === 'heavy').length,
    checkedJobs: jobs.filter((job) => job.isChecked).length,
    firstGreenJobs: jobs.filter((job) => job.isFirstGreen).length,
    completedJobs: jobs.filter((job) => job.isCompleted).length,
    continuedJobs: jobs.filter((job) => job.isContinued).length,
    unfinishedJobs: jobs.filter((job) => job.isUnfinished).length,
    pricedJobs: costs.length,
    pricedGreenJobs: costs.filter((cost) => cost.isGreen).length,
    pricedCostUsd: costs.reduce((sum, cost) => sum + cost.usd, 0),
  };
};

type CompareRowsParams = {
  readonly left: ModelOutcomeRow;
  readonly right: ModelOutcomeRow;
};

const compareRows = ({ left, right }: CompareRowsParams): number => {
  if (left.role !== right.role) {
    return MODEL_OUTCOME_ROLES.indexOf(left.role) - MODEL_OUTCOME_ROLES.indexOf(right.role);
  }
  if (left.jobs !== right.jobs) {
    return right.jobs - left.jobs;
  }
  return left.model === right.model
    ? left.provider.localeCompare(right.provider)
    : left.model.localeCompare(right.model);
};

const outcomeRowsOf = ({ jobs }: JobsParams): ReadonlyArray<ModelOutcomeRow> => {
  const groups = new Map<string, Array<Job>>();
  for (const job of jobs) {
    const key = JSON.stringify([job.role, job.provider, job.model]);
    const group = groups.get(key) ?? [];
    group.push(job);
    groups.set(key, group);
  }
  return [...groups.values()]
    .flatMap((group) => {
      const row = outcomeRowOf({ jobs: group });
      return row === null ? [] : [row];
    })
    .sort((left, right) => compareRows({ left, right }));
};

export const getModelOutcomes = async ({
  db,
  workspaceId,
  sinceMs,
}: ModelOutcomesParams): Promise<ModelOutcomes> => {
  const rows = await selectDelegations({ db, workspaceId });
  const followers = followersOf({ rows });
  const verdicts = verdictsOf({ rows });
  const all = rows.flatMap((row) => {
    const job = jobOf({ row, followers, verdicts, sinceMs });
    return job === null ? [] : [job];
  });
  const jobs = all.filter((job) => !job.hasMoved);
  return {
    jobs: jobs.length,
    verdictJobs: jobs.filter((job) => job.hasVerdict).length,
    checkedJobs: jobs.filter((job) => job.isChecked).length,
    movedJobs: all.length - jobs.length,
    rows: outcomeRowsOf({ jobs }),
  };
};
