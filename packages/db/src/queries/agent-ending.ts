type EndingRow = {
  readonly status: string;
  readonly last_finished_at: number | null;
  readonly stopped_at: number | null;
  readonly stopped_by: string | null;
};

export type AgentEndingColumns = {
  readonly run_outcome?: string | null;
  readonly run_ended_at?: number | null;
};

type SettledParams<TRow> = {
  readonly row: TRow & AgentEndingColumns;
};

type StatusParams = {
  readonly alias: string;
};

type EndingParams = {
  readonly column: 'outcome' | 'ended_at';
  readonly runId: string;
};

const runEndingSql = ({ column, runId }: EndingParams): string =>
  `(SELECT ending.${column} FROM auto_attempts ending
    WHERE ending.run_id = ${runId} AND ending.state = 'ended'
    ORDER BY ending.ended_at DESC LIMIT 1)`;

const RUN_OF_ROW = 'agents.provider_run_id';

const IS_DELIVERED = `${runEndingSql({ column: 'outcome', runId: RUN_OF_ROW })} = 'completed'`;

export const AGENT_ENDING_COLUMNS = `
  CASE WHEN status = 'stopped' THEN ${runEndingSql({ column: 'outcome', runId: 'provider_run_id' })} END AS run_outcome,
  CASE WHEN status = 'stopped' THEN ${runEndingSql({ column: 'ended_at', runId: 'provider_run_id' })} END AS run_ended_at`;

export const CLOSE_LEFT_RUNNING = `UPDATE agents SET
  status = CASE WHEN ${IS_DELIVERED} THEN 'completed' ELSE 'stopped' END,
  last_finished_at = CASE WHEN ${IS_DELIVERED}
    THEN ${runEndingSql({ column: 'ended_at', runId: RUN_OF_ROW })} ELSE last_finished_at END,
  stopped_at = CASE WHEN ${IS_DELIVERED} THEN NULL ELSE ? END,
  stopped_by = CASE WHEN ${IS_DELIVERED} THEN NULL ELSE 'app' END`;

export const settledStatusSql = ({ alias }: StatusParams): string =>
  `CASE WHEN ${alias}.status = 'stopped'
      AND ${runEndingSql({ column: 'outcome', runId: `${alias}.provider_run_id` })} = 'completed'
      AND ${alias}.stopped_at >= ${runEndingSql({ column: 'ended_at', runId: `${alias}.provider_run_id` })}
    THEN 'completed' ELSE ${alias}.status END`;

export const settledRowOf = <TRow extends EndingRow>({ row }: SettledParams<TRow>): TRow => {
  const endedAt = row.run_ended_at ?? null;
  const isAfterTheEnd =
    row.status === 'stopped' &&
    endedAt !== null &&
    row.stopped_at !== null &&
    row.stopped_at >= endedAt;
  if (!isAfterTheEnd) {
    return row;
  }
  if (row.run_outcome === 'completed') {
    return {
      ...row,
      status: 'completed',
      last_finished_at: endedAt,
      stopped_at: null,
      stopped_by: null,
    };
  }
  return row.run_outcome === 'blocked' && row.stopped_by === 'app'
    ? { ...row, stopped_by: 'blocked' }
    : row;
};
