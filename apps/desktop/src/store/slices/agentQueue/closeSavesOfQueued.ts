import type { AgentId } from '@goodboy/types';
import { closeSavesSaid } from '../browser-lend/closeSavesSaid';
import { sessionOfAgent } from './sessionOfAgent';
import type { GetFn } from './types';

type Params = Readonly<{
  get: GetFn;
  agentId: AgentId;
}>;

export const closeSavesOfQueued = async ({ get, agentId }: Params): Promise<void> => {
  const sessionId = sessionOfAgent({ get, agentId });
  if (sessionId !== undefined) {
    await closeSavesSaid({ get, sessionId });
  }
};
