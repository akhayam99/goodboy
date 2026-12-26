import type { Database } from '@goodboy/db';
import type { AgentId, WorkspaceId, WorkspaceProfile } from '@goodboy/types';
import { normalizeWorkspaceProfile } from '../../../../shared/utils/normalizeWorkspaceProfile';
import { workspaceInstructionsOf } from '../../../../shared/utils/workspaceInstructionsOf';
import { readRunGuidance } from '../../../runtime/runGuidance/readRunGuidance';
import type { AppState } from '../../../types';

type Params = {
  readonly db: Database;
  readonly state: Pick<AppState, 'workspaceOverrides' | 'workspaces'>;
  readonly workspaceId: WorkspaceId;
  readonly guidedAgentId: AgentId | null;
  readonly isInRun: boolean;
};

export const turnProfileOf = async ({
  db,
  state,
  workspaceId,
  guidedAgentId,
  isInRun,
}: Params): Promise<WorkspaceProfile> => {
  const profile = normalizeWorkspaceProfile({
    profile: state.workspaces.find((workspace) => workspace.id === workspaceId)?.profile,
  });
  const held =
    guidedAgentId === null
      ? null
      : await readRunGuidance({ db, workspaceId, agentId: guidedAgentId });
  const instructions =
    isInRun || held !== null
      ? (profile.workingRules ?? '')
      : workspaceInstructionsOf({ state, workspaceId });
  const isHeld = instructions === '' || held?.includes(instructions) === true;
  return { ...profile, workingRules: isHeld ? null : instructions };
};
