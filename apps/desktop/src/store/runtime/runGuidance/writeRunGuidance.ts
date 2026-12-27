import type { Database } from '@goodboy/db';
import type { AgentId, WorkspaceId } from '@goodboy/types';
import { updateRunGuidance } from './updateRunGuidance';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly agentId: AgentId;
  readonly text: string;
};

export const writeRunGuidance = ({ db, workspaceId, agentId, text }: Params): Promise<void> => {
  const guidance = text.trim();
  return updateRunGuidance({
    db,
    workspaceId,
    change: ({ agents }) =>
      agents[agentId] === guidance ? agents : { ...agents, [agentId]: guidance },
  });
};
