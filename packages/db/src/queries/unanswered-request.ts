import { brandId, type AgentId, type AutoTreeId } from '@goodboy/types';
import type { Database } from '../client';
import { isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

export type UnansweredRequest = Readonly<{
  agentId: AgentId;
  toolUseId: string;
  toolName: string;
  input: unknown;
  isUnanswered: boolean;
  reason: string | null;
}>;

type Params = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
};

type Row = {
  readonly agent_id: string;
  readonly request: string;
  readonly is_unanswered: number | null;
  readonly reason: string | null;
};

type RequestEvent = {
  readonly toolUseId: string;
  readonly toolName: string;
  readonly input: unknown;
};

const storedAskOf = ({ request }: Pick<Row, 'request'>): RequestEvent | null => {
  const { toolUseId, toolName, input } = parseJsonColumn({
    value: request,
    isValid: isJsonRecord,
    fallback: {},
  });
  return typeof toolUseId === 'string' && typeof toolName === 'string'
    ? { toolUseId, toolName, input }
    : null;
};

export const listUnansweredRequests = async ({
  db,
  treeId,
}: Params): Promise<ReadonlyArray<UnansweredRequest>> => {
  const rows = await db.select<Row>(
    `SELECT ask.agent_id, ask.payload AS request,
            json_extract(answer.payload, '$.isUnanswered') AS is_unanswered,
            json_extract(answer.payload, '$.reason') AS reason
     FROM (SELECT DISTINCT child_agent_id FROM auto_delegations WHERE tree_id = ?) child
     JOIN live_agents a ON a.id = child.child_agent_id
     JOIN auto_attempts run ON run.run_id = a.provider_run_id AND run.state = 'ended'
     JOIN turn_events answer ON answer.agent_id = a.id AND answer.created_at >= run.ended_at
      AND json_extract(answer.payload, '$.kind') = 'permission_decision'
      AND json_extract(answer.payload, '$.decidedBy') = 'engine'
      AND json_extract(answer.payload, '$.decision') = 'deny'
      AND json_extract(answer.payload, '$.runId') = a.provider_run_id
     JOIN turn_events ask ON ask.agent_id = a.id
      AND ask.created_at BETWEEN run.started_at AND answer.created_at
      AND json_extract(ask.payload, '$.kind') = 'permission_request'
      AND json_extract(ask.payload, '$.toolUseId') = json_extract(answer.payload, '$.toolUseId')
     ORDER BY ask.created_at ASC, ask.rowid ASC`,
    [treeId],
  );
  return rows.flatMap((row) => {
    const request = storedAskOf(row);
    if (request === null) {
      return [];
    }
    const isUnanswered = row.is_unanswered === 1;
    return [
      {
        agentId: brandId<AgentId>({ value: row.agent_id }),
        ...request,
        isUnanswered,
        reason: isUnanswered ? null : row.reason,
      },
    ];
  });
};
