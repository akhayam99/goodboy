import type { Database } from '@goodboy/db';
import type { AgentId, WorkspaceId, WorkspaceProfile } from '@goodboy/types';
import { holdsWholeText } from '../../../../shared/utils/holdsWholeText';
import { normalizeWorkspaceProfile } from '../../../../shared/utils/normalizeWorkspaceProfile';
import { workspaceInstructionsOf } from '../../../../shared/utils/workspaceInstructionsOf';
import { hasRunGuidanceEntry } from '../../../runtime/runGuidance/hasRunGuidanceEntry';
import { readRunGuidance } from '../../../runtime/runGuidance/readRunGuidance';
import type { AppState } from '../../../types';

type Params = {
  readonly db: Database;
  readonly state: Pick<AppState, 'workspaceOverrides' | 'workspaces'>;
  readonly workspaceId: WorkspaceId;
  readonly guidedAgentId: AgentId | null;
};

export const turnProfileOf = async ({
  db,
  state,
  workspaceId,
  guidedAgentId,
}: Params): Promise<WorkspaceProfile> => {
  const profile = normalizeWorkspaceProfile({
    profile: state.workspaces.find((workspace) => workspace.id === workspaceId)?.profile,
  });
  const entry =
    guidedAgentId === null
      ? { text: null, hasEntry: false }
      : {
          text: await readRunGuidance({ db, workspaceId, agentId: guidedAgentId }),
          hasEntry: await hasRunGuidanceEntry({ db, workspaceId, agentId: guidedAgentId }),
        };
  if (entry.hasEntry && entry.text === null) {
    return { ...profile, workingRules: null };
  }
  const instructions = entry.hasEntry
    ? (profile.workingRules ?? '')
    : workspaceInstructionsOf({ state, workspaceId });
  const isHeld = holdsWholeText({ text: entry.text ?? '', part: instructions });
  return { ...profile, workingRules: isHeld ? null : instructions };
};
