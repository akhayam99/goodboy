import type { AgentId } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { waitedFolderNameOf } from '../WriteDestinationControl/waitedFolderNameOf';

type Params = {
  readonly state: Pick<AppStore, 'agentWriterWait' | 'projects'>;
  readonly agentId: AgentId | null;
};

export const heldForOf = ({ state, agentId }: Params): string | null => {
  const wait = agentId === null ? undefined : state.agentWriterWait[agentId];
  if (wait === undefined) {
    return null;
  }
  return wait.blockedPart ?? waitedFolderNameOf({ state, wait }) ?? 'the folder';
};
