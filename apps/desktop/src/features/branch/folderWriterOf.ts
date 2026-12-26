import type { Agent, MountId, SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { isReadOnlyAgent } from '../session/isReadOnlyAgent';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns' | 'sessionProjectMounts'>;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const folderWriterOf = ({ state, sessionId, mountId }: Params): string | null => {
  const isOnlyFolder = (state.sessionProjectMounts[sessionId] ?? []).length === 1;
  const writer = (state.sessionPhaseRuns[sessionId] ?? NO_AGENTS).find((agent) => {
    if (agent.status !== 'running' || isReadOnlyAgent({ agent })) {
      return false;
    }
    return 'mountId' in agent && agent.mountId != null ? agent.mountId === mountId : isOnlyFolder;
  });
  return writer?.name ?? null;
};
