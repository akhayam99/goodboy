import { getWorkspaceValue, type Database } from '@goodboy/db';
import type { AgentId, WorkspaceId } from '@goodboy/types';
import { parseRunGuidance } from './parseRunGuidance';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly agentId: AgentId;
};

export const hasRunGuidanceEntry = async ({
  db,
  workspaceId,
  agentId,
}: Params): Promise<boolean> => {
  const raw = await getWorkspaceValue({ db, workspaceId, key: 'run.guidance' });
  return parseRunGuidance({ raw }).agents[agentId] !== undefined;
};
