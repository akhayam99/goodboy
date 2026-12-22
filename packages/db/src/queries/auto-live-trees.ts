import type { AgentId } from '@goodboy/types';
import type { Database } from '../client';

type CountRow = {
  readonly live: number;
};

type Params = {
  readonly db: Database;
};

export const countLiveAutoTrees = async ({ db }: Params): Promise<number> => {
  const rows = await db.select<CountRow>(
    `SELECT COUNT(*) AS live FROM auto_trees
     WHERE phase IN ('deciding', 'delegating', 'waiting', 'merging', 'stopping')`,
  );
  return rows[0]?.live ?? 0;
};

type ReadAutoTreeRootMountIdParams = {
  readonly db: Database;
  readonly rootAgentId: AgentId;
};

type RootMountRow = {
  readonly mount_id: string | null;
};

export const readAutoTreeRootMountId = async ({
  db,
  rootAgentId,
}: ReadAutoTreeRootMountIdParams): Promise<string | null | undefined> => {
  const rows = await db.select<RootMountRow>('SELECT mount_id FROM live_agents WHERE id = ?', [
    rootAgentId,
  ]);
  return rows[0] === undefined ? undefined : rows[0].mount_id;
};
