import type { AgentId } from '@goodboy/types';
import { getAutoTreeByRootAgent } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { stopTreeForDelete } from './stopTreeForDelete';

type Params = {
  readonly agentId: AgentId;
};

export const stopAutoTreeForDelete = async ({ agentId }: Params): Promise<void> => {
  const tree = await getAutoTreeByRootAgent({ db: tauriDatabase, rootAgentId: agentId });
  if (tree === null) {
    return;
  }
  await stopTreeForDelete({ tree, subject: 'agent' });
};
