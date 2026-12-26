import type { AgentId, SessionId, SessionProjectMount } from '@goodboy/types';
import { classifyAgent } from '../../../features/session/agent-kind';
import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';
import type { AppState } from '../../types';
import { selectFirstLapProject } from '../../slices/bootstrap/firstLap';
import { rewriterCopyFor } from '../../slices/history/rewriterCopyFor';
import { inPlaceFoldersOf } from '../../slices/project-mounts/inPlaceFoldersOf';
import { selectActiveMount, selectMountById } from '../../slices/project-mounts/selectors';
import { selectAutomaticTurnMount } from '../../slices/project-mounts/selectAutomaticTurnMount';
import { pinnedMountIdOf } from '../../slices/workflows/runMount/pinnedMountIdOf';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

type MountParams = {
  readonly mount: SessionProjectMount;
};

const SESSION_FOLDER = "In the session's own folder";

export type RunSpot = Readonly<{ place: string; name: string; folder: string | null }>;

const mountPlaceOf = ({ mount }: MountParams): string =>
  isBranchlessSession({ branch: mount.branch })
    ? `In ${mount.mountName}`
    : `In ${mount.mountName}, branch ${mount.branch}`;

export const runSpotOf = ({ state, sessionId, agentId }: Params): RunSpot | null => {
  if (sessionId === null || agentId === null) {
    return null;
  }
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  if (agent === undefined) {
    return null;
  }
  const isInCopy =
    classifyAgent({ agent, override: state.agentKindOverride[agentId] ?? null }) === 'resolver';
  const copy = rewriterCopyFor({ state, sessionId, agentId });
  const pinnedId = copy?.mountId ?? pinnedMountIdOf({ state, sessionId, agent });
  if (pinnedId !== null) {
    const pinned = selectMountById({ state, sessionId, mountId: pinnedId });
    if (pinned === null) {
      return null;
    }
    const place = mountPlaceOf({ mount: pinned });
    const name = pinned.mountName;
    return copy === null
      ? { place, name, folder: isInCopy ? null : pinned.worktreePath }
      : { place: place.replace('In ', 'In a copy of '), name, folder: copy.copyPath };
  }
  const mount =
    selectActiveMount({ state, sessionId }) ?? selectAutomaticTurnMount({ state, sessionId });
  if (mount !== null) {
    return {
      place: mountPlaceOf({ mount }),
      name: mount.mountName,
      folder: isInCopy ? null : mount.worktreePath,
    };
  }
  const folder =
    selectFirstLapProject({ state, sessionId }) ?? inPlaceFoldersOf({ state, sessionId })[0];
  return folder === undefined
    ? { place: SESSION_FOLDER, name: '', folder: null }
    : { place: `In ${folder.name}`, name: folder.name, folder: folder.rootPath };
};
