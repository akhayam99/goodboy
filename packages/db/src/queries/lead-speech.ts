import type { AgentId } from '@goodboy/types';
import type { Database } from '../client';

export type LeadSpokenText = Readonly<{
  startMs: number;
  endMs: number;
  text: string;
}>;

export type LeadSpoken = Readonly<{
  texts: ReadonlyArray<LeadSpokenText>;
  readMs: ReadonlyArray<number>;
  fromMs: number | null;
}>;

type SpokenRow = {
  readonly agent_id: AgentId;
  readonly kind: string;
  readonly start_at: number;
  readonly end_at: number;
  readonly text: string | null;
};

type Params = {
  readonly db: Database;
  readonly agentIds: ReadonlyArray<AgentId>;
};

type RowsParams = {
  readonly rows: ReadonlyArray<SpokenRow>;
};

const KIND = "json_extract(payload, '$.kind')";

const leadSpokenOf = ({ rows }: RowsParams): LeadSpoken => ({
  texts: rows.flatMap((row) =>
    row.kind === 'assistant_text'
      ? [{ startMs: row.start_at, endMs: row.end_at, text: row.text ?? '' }]
      : [],
  ),
  readMs: rows.flatMap((row) => (row.kind === 'user_text' ? [row.start_at] : [])),
  fromMs: rows[0]?.start_at ?? null,
});

export const listLeadSpeech = async ({
  db,
  agentIds,
}: Params): Promise<ReadonlyMap<AgentId, LeadSpoken>> => {
  const byAgent = new Map<AgentId, Array<SpokenRow>>(agentIds.map((id) => [id, []]));
  if (agentIds.length === 0) {
    return new Map();
  }
  const rows = await db.select<SpokenRow>(
    `WITH told AS (
       SELECT agent_id, created_at, rowid AS seq, ${KIND} AS kind,
         json_extract(payload, '$.runId') AS run_id,
         json_extract(payload, '$.delta') AS delta
       FROM turn_events
       WHERE agent_id IN (${agentIds.map(() => '?').join(', ')})
         AND ${KIND} NOT IN ('usage', 'tool_call_end', 'provider_session_init', 'browser_step')
     ), cut AS (
       SELECT *, (kind <> 'assistant_text' OR LAG(kind) OVER said IS NOT 'assistant_text'
         OR LAG(run_id) OVER said IS NOT run_id) AS is_start
       FROM told
       WINDOW said AS (PARTITION BY agent_id ORDER BY created_at, seq)
     ), placed AS (
       SELECT *, SUM(is_start) OVER (
         PARTITION BY agent_id ORDER BY created_at, seq ROWS UNBOUNDED PRECEDING
       ) AS block
       FROM cut
     )
     SELECT agent_id, MIN(kind) AS kind, MIN(created_at) AS start_at, MAX(created_at) AS end_at,
       group_concat(delta, '' ORDER BY created_at, seq) AS text
     FROM placed
     WHERE kind IN ('assistant_text', 'user_text') OR block = 1
     GROUP BY agent_id, block
     ORDER BY agent_id, block`,
    [...agentIds],
  );
  for (const row of rows) {
    byAgent.get(row.agent_id)?.push(row);
  }
  return new Map([...byAgent].map(([agentId, own]) => [agentId, leadSpokenOf({ rows: own })]));
};
