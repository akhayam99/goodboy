import type { AgentId, SessionId, SessionProjectMount } from '@goodboy/types';
import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';
import type { AppStore } from '../../store';
import { selectFirstLapProject } from '../../slices/bootstrap/firstLap';
import { rewriterCopyFor } from '../../slices/history/rewriterCopyFor';
import { inPlaceFoldersOf } from '../../slices/project-mounts/inPlaceFoldersOf';
import { selectActiveMount, selectMountById } from '../../slices/project-mounts/selectors';
import { selectAutomaticTurnMount } from '../../slices/project-mounts/selectAutomaticTurnMount';
import { pinnedMountIdOf } from '../../slices/workflows/runMount/pinnedMountIdOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

type MountParams = {
  readonly mount: SessionProjectMount;
};

const SESSION_FOLDER = "In the session's own folder";

const mountPlaceOf = ({ mount }: MountParams): string =>
  isBranchlessSession({ branch: mount.branch })
    ? `In ${mount.mountName}`
    : `In ${mount.mountName}, branch ${mount.branch}`;

export const runPlaceOf = ({ state, sessionId, agentId }: Params): string | null => {
  if (sessionId === null || agentId === null) {
    return null;
  }
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  if (agent === undefined) {
    return null;
  }
  const copy = rewriterCopyFor({ state, sessionId, agentId });
  const pinnedId = copy?.mountId ?? pinnedMountIdOf({ state, sessionId, agent });
  if (pinnedId !== null) {
    const pinned = selectMountById({ state, sessionId, mountId: pinnedId });
    if (pinned === null) {
      return null;
    }
    const place = mountPlaceOf({ mount: pinned });
    return copy === null ? place : place.replace('In ', 'In a copy of ');
  }
  const mount =
    selectActiveMount({ state, sessionId }) ?? selectAutomaticTurnMount({ state, sessionId });
  if (mount !== null) {
    return mountPlaceOf({ mount });
  }
  const folder =
    selectFirstLapProject({ state, sessionId }) ?? inPlaceFoldersOf({ state, sessionId })[0];
  return folder === undefined ? SESSION_FOLDER : `In ${folder.name}`;
};
