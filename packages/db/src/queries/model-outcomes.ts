import { isProviderName, type ProviderName, type WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';
import type { AutoOutcome } from './auto-delegations';

export const MODEL_OUTCOME_ROLES = ['implementer', 'tester', 'ci-fixer', 'docs'] as const;

export type ModelOutcomeRole = (typeof MODEL_OUTCOME_ROLES)[number];

export type ModelOutcomeRow = Readonly<{
  role: ModelOutcomeRole;
  provider: ProviderName;
  model: string;
  checkedJobs: number;
  firstGreenJobs: number;
}>;

export type ModelOutcomesParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number | null;
};

type DelegationRow = {
  readonly id: string;
  readonly role: string;
  readonly outcome: AutoOutcome | null;
  readonly retry_of: string | null;
  readonly revise_of: string | null;
  readonly adopted: number;
  readonly created_at: number;
  readonly settled_at: number | null;
  readonly provider: string | null;
  readonly model: string | null;
  readonly failovers: number;
  readonly mount_id: string | null;
  readonly branch: string | null;
  readonly replaces: string | null;
  readonly continued_from: string | null;
  readonly verdict: string | null;
  readonly changed_files: number | null;
  readonly changed_lines: number | null;
  readonly runs: number;
  readonly started_at: number | null;
  readonly ended_at: number | null;
};

type SelectDelegationsParams = Pick<ModelOutcomesParams, 'db' | 'workspaceId'>;

const selectDelegations = ({ db, workspaceId }: SelectDelegationsParams) =>
  db.select<DelegationRow>(
    `SELECT d.id, d.role, d.outcome, d.retry_of, d.revise_of, d.adopted,
            d.created_at, d.settled_at,
            turns.provider, turns.model,
            COALESCE(json_array_length(d.routing_json, '$.failovers'), 0) AS failovers,
            json_extract(d.target_json, '$.mountId') AS mount_id,
            json_extract(d.target_json, '$.branch') AS branch,
            json_extract(d.request_json, '$.replaces') AS replaces,
            json_extract(d.request_json, '$.continueWith.from') AS continued_from,
            json_extract(d.result_json, '$.verified.checksRun.verdict') AS verdict,
            json_extract(d.result_json, '$.verified.changedTotals.files') AS changed_files,
            json_extract(d.result_json, '$.verified.changedLines') AS changed_lines,
            COALESCE(a.runs, 0) AS runs,
            a.started_at, a.ended_at
       FROM auto_delegations d
       JOIN auto_trees t ON t.id = d.tree_id
       JOIN sessions s ON s.id = t.session_id
       LEFT JOIN (
         SELECT delegation_id, COUNT(run_id) AS runs,
                MIN(started_at) AS started_at, MAX(ended_at) AS ended_at
           FROM auto_attempts
          GROUP BY delegation_id
       ) a ON a.delegation_id = d.id
       LEFT JOIN (
         SELECT delegation_id, run_id, MAX(ordinal) FROM auto_attempts
          WHERE run_id IS NOT NULL
          GROUP BY delegation_id
       ) last_run ON last_run.delegation_id = d.id
       LEFT JOIN agent_turn_spans turns ON turns.run_id = last_run.run_id
      WHERE s.workspace_id = ?`,
    [workspaceId],
  );

type RowParams = {
  readonly row: DelegationRow;
};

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

type FirstRunParams = RowParams & {
  readonly followers: RowGroups;
};

const firstRunOf = ({ row, followers }: FirstRunParams): DelegationRow | undefined => {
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
    )[0];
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

type CheckedJob = Readonly<{
  role: ModelOutcomeRole;
  provider: ProviderName;
  model: string;
  isFirstGreen: boolean;
}>;

type JobParams = FirstRunParams & StartedRedParams & Pick<ModelOutcomesParams, 'sinceMs'>;

const checkedJobOf = ({ row, followers, verdicts, sinceMs }: JobParams): CheckedJob | null => {
  const role = MODEL_OUTCOME_ROLES.find((candidate) => candidate === row.role);
  if (role === undefined || !isRoot({ row })) {
    return null;
  }
  const first = firstRunOf({ row, followers });
  if (
    first === undefined ||
    first.settled_at === null ||
    first.settled_at < (sinceMs ?? 0) ||
    first.outcome !== 'completed' ||
    first.failovers > 0 ||
    first.replaces !== null ||
    !hasVerdict({ row: first }) ||
    !hasChangedFiles({ row: first }) ||
    hasStartedRed({ row: first, verdicts })
  ) {
    return null;
  }
  const { provider, model } = first;
  if (!isProviderName(provider) || model === null) {
    return null;
  }
  return { role, provider, model, isFirstGreen: first.verdict === 'green' };
};

export const getModelOutcomes = async ({
  db,
  workspaceId,
  sinceMs,
}: ModelOutcomesParams): Promise<ReadonlyArray<ModelOutcomeRow>> => {
  const rows = await selectDelegations({ db, workspaceId });
  const followers = followersOf({ rows });
  const verdicts = verdictsOf({ rows });
  const outcomes = new Map<string, ModelOutcomeRow>();
  for (const row of rows) {
    const job = checkedJobOf({ row, followers, verdicts, sinceMs });
    if (job === null) {
      continue;
    }
    const { role, provider, model } = job;
    const key = JSON.stringify([role, provider, model]);
    const known = outcomes.get(key);
    outcomes.set(key, {
      role,
      provider,
      model,
      checkedJobs: (known?.checkedJobs ?? 0) + 1,
      firstGreenJobs: (known?.firstGreenJobs ?? 0) + (job.isFirstGreen ? 1 : 0),
    });
  }
  return [...outcomes.values()];
};
