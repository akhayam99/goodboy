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

type MountRow = {
  readonly id: string;
};

type LeadRow = {
  readonly id: string;
  readonly root_agent_id: string;
};

const mountsOfNewLeadOf = async ({
  db,
  sessionId,
  agentId,
}: Params): Promise<ReadonlyArray<string>> => {
  const [agent] = await db.select<AgentMountRow>('SELECT mount_id FROM agents WHERE id = ?', [
    agentId,
  ]);
  if (agent?.mount_id != null) {
    return [agent.mount_id];
  }
  const attached = await db.select<MountRow>(
    `SELECT id FROM session_worktrees
     WHERE session_id = ? AND is_attached = 1 AND disk_state IN ('present', 'unchecked')`,
    [sessionId],
  );
  return attached.map((mount) => mount.id);
};

const LIVE_WORK = `(t.active_run_id IS NOT NULL OR EXISTS (
  SELECT 1 FROM auto_delegations d
  WHERE d.tree_id = t.id AND d.state IN ('starting', 'running')))`;

export const activeLeadOnMount = async ({
  db,
  sessionId,
  agentId,
}: Params): Promise<ActiveLead | null> => {
  const mounts = await mountsOfNewLeadOf({ db, sessionId, agentId });
  if (mounts.length === 0) {
    return null;
  }
  const marks = mounts.map(() => '?').join(', ');
  const [busy] = await db.select<LeadRow>(
    `SELECT t.id, t.root_agent_id FROM auto_trees t
     WHERE t.session_id = ? AND t.root_agent_id <> ? AND t.stop_state = 'none'
       AND t.phase NOT IN ('done', 'finished', 'blocked', 'stopping', 'stopped')
       AND ${LIVE_WORK}
       AND (t.primary_mount_id IN (${marks}) OR EXISTS (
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
