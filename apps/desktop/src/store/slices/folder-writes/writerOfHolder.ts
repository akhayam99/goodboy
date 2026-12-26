import type { FolderWriter } from './folderWriter';
import type { AppState } from '../../types';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns'>;
  readonly holder: string | null;
};

export const writerOfHolder = ({ state, holder }: Params): FolderWriter | null => {
  const agent = Object.values(state.sessionPhaseRuns)
    .flat()
    .find((candidate) => candidate.id === holder);
  return agent === undefined
    ? null
    : { sessionId: agent.sessionId, agentId: agent.id, name: agent.name };
};
