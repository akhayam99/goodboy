import { brandId, type AgentId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import type { Database } from '../client';

export type LeadSpeechEvent =
  | Readonly<{ kind: 'assistant_text'; runId: ProviderRunId; delta: string; at: IsoDateTime }>
  | Readonly<{ kind: 'lead_edit'; sha: string; state: string; at: IsoDateTime }>
  | Readonly<{ kind: 'user_text' | 'break'; at: IsoDateTime }>;

type SpeechRow = {
  readonly agent_id: AgentId;
  readonly kind: string;
  readonly created_at: number;
  readonly run_id: string | null;
  readonly delta: string | null;
  readonly sha: string | null;
  readonly state: string | null;
};

type Params = {
  readonly db: Database;
  readonly agentIds: ReadonlyArray<AgentId>;
};

type RowParams = {
  readonly row: SpeechRow;
};

const KIND = "json_extract(payload, '$.kind')";

const eventOf = ({ row }: RowParams): LeadSpeechEvent => {
  const at = brandId<IsoDateTime>({ value: new Date(row.created_at).toISOString() });
  if (row.kind === 'assistant_text' && row.delta !== null) {
    const runId = brandId<ProviderRunId>({ value: row.run_id ?? '' });
    return { kind: 'assistant_text', runId, delta: row.delta, at };
  }
  if (row.kind === 'lead_edit' && row.sha !== null) {
    return { kind: 'lead_edit', sha: row.sha, state: row.state ?? 'applied', at };
  }
  return { kind: row.kind === 'user_text' ? 'user_text' : 'break', at };
};

export const listLeadSpeechEvents = async ({
  db,
  agentIds,
}: Params): Promise<ReadonlyMap<AgentId, ReadonlyArray<LeadSpeechEvent>>> => {
  const byAgent = new Map<AgentId, Array<LeadSpeechEvent>>(agentIds.map((id) => [id, []]));
  if (agentIds.length === 0) {
    return byAgent;
  }
  const rows = await db.select<SpeechRow>(
    `SELECT agent_id, created_at, ${KIND} AS kind,
       json_extract(payload, '$.runId') AS run_id,
       json_extract(payload, '$.delta') AS delta,
       json_extract(payload, '$.sha') AS sha,
       CASE WHEN ${KIND} = 'lead_edit' THEN json_extract(payload, '$.state') END AS state
     FROM turn_events
     WHERE agent_id IN (${agentIds.map(() => '?').join(', ')})
       AND ${KIND} NOT IN ('usage', 'tool_call_end', 'provider_session_init')
     ORDER BY agent_id, created_at, rowid`,
    [...agentIds],
  );
  for (const row of rows) {
    byAgent.get(row.agent_id)?.push(eventOf({ row }));
  }
  return byAgent;
};
