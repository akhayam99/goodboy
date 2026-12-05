import { brandId, type AcpAgent, type AcpAgentId, type IsoDateTime } from '@goodboy/types';
import type { Database } from '../client';
import { isStringArray, parseJsonColumn } from '../shared/parseJsonColumn';

type AgentRow = {
  id: string;
  name: string;
  command: string;
  args: string;
  created_at: number;
};

type ToAgentParams = {
  readonly row: AgentRow;
};

const toAgent = ({ row }: ToAgentParams): AcpAgent => ({
  id: brandId<AcpAgentId>({ value: row.id }),
  name: row.name,
  command: row.command,
  args: parseJsonColumn({ value: row.args, isValid: isStringArray, fallback: [] }),
  createdAt: brandId<IsoDateTime>({ value: new Date(row.created_at).toISOString() }),
});

type DbParams = {
  readonly db: Database;
};

type AgentParams = DbParams & {
  readonly agent: AcpAgent;
};

type AgentIdParams = DbParams & {
  readonly id: AcpAgentId;
};

export const listAcpAgents = async ({ db }: DbParams): Promise<ReadonlyArray<AcpAgent>> => {
  const rows = await db.select<AgentRow>(
    'SELECT * FROM acp_agents ORDER BY created_at ASC, id ASC',
  );
  return rows.map((row) => toAgent({ row }));
};

export const insertAcpAgent = async ({ db, agent }: AgentParams): Promise<void> => {
  const at = Date.parse(agent.createdAt);
  await db.execute(
    `INSERT INTO acp_agents (id, name, command, args, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [agent.id, agent.name, agent.command, JSON.stringify(agent.args), at, at],
  );
};

export const deleteAcpAgent = async ({ db, id }: AgentIdParams): Promise<void> => {
  await db.execute('DELETE FROM acp_agents WHERE id = ?', [id]);
};
