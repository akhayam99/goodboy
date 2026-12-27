import { runSpotOf } from '../../../store/hooks/useRunPlace/runSpotOf';
import type { RunFolder } from './folderLabelled';

type Params = Parameters<typeof runSpotOf>[0];

export const runFolderOf = ({ state, sessionId, agentId }: Params): RunFolder | null => {
  const spot = runSpotOf({ state, sessionId, agentId });
  return spot === null || spot.folder === null ? null : { path: spot.folder, name: spot.name };
};
