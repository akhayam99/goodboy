import type { Database } from '@goodboy/db';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export type ActiveLead = Readonly<{
  treeId: string;
  rootAgentId: AgentId;
}>;

type AgentMountRow = {
  readonly mount_id: string | null;
};

type LeadRow = {
  readonly id: string;
  readonly root_agent_id: string;
};

type TargetRow = {
  readonly mount_id: string | null;
};

export const mountsOfLeadOf = async ({ db, agentId }: Params): Promise<ReadonlyArray<string>> => {
  const [own, worked] = await Promise.all([
    db.select<AgentMountRow>('SELECT mount_id FROM agents WHERE id = ?', [agentId]),
    db.select<TargetRow>(
      `SELECT DISTINCT json_extract(d.target_json, '$.mountId') AS mount_id
       FROM auto_trees t
       JOIN auto_delegations d ON d.tree_id = t.id AND d.generation = t.generation
       WHERE t.root_agent_id = ?`,
      [agentId],
    ),
  ]);
  const ids = [...own, ...worked].flatMap((row) => (row.mount_id === null ? [] : [row.mount_id]));
  return [...new Set(ids)];
};

export const activeLeadOnMount = async ({
  db,
  sessionId,
  agentId,
}: Params): Promise<ActiveLead | null> => {
  const mounts = await mountsOfLeadOf({ db, sessionId, agentId });
  if (mounts.length === 0) {
    return null;
  }
  const marks = mounts.map(() => '?').join(', ');
  const [busy] = await db.select<LeadRow>(
    `SELECT t.id, t.root_agent_id FROM auto_trees t
     WHERE t.session_id = ? AND t.root_agent_id <> ?
       AND ((t.stop_state = 'none'
             AND t.phase NOT IN ('done', 'finished', 'blocked', 'stopping', 'stopped')
             AND t.active_run_id IS NOT NULL
             AND (SELECT a.mount_id FROM live_agents a WHERE a.id = t.root_agent_id) IN (${marks}))
         OR EXISTS (
           SELECT 1 FROM auto_delegations d
           WHERE d.tree_id = t.id AND d.state IN ('starting', 'running')
             AND json_extract(d.target_json, '$.mountId') IN (${marks})))
     ORDER BY t.created_at
     LIMIT 1`,
    [sessionId, agentId, ...mounts, ...mounts],
  );
  return busy === undefined
    ? null
    : { treeId: busy.id, rootAgentId: brandId<AgentId>({ value: busy.root_agent_id }) };
};
