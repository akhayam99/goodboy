import type { AgentId } from '@goodboy/types';
import { isOffered } from '../../../shared/platform/isOffered';
import { closeBrowserSaves } from '../browser-lend/closeBrowserSaves';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { sessionOfAgent } from './sessionOfAgent';
import type { GetFn } from './types';

type Params = Readonly<{
  get: GetFn;
  agentId: AgentId;
}>;

export const closeSavesOfQueued = async ({ get, agentId }: Params): Promise<void> => {
  const sessionId = sessionOfAgent({ get, agentId });
  if (sessionId === undefined || !isOffered({ thing: 'agentsInBrowser' })) {
    return;
  }
  try {
    await closeBrowserSaves({ get, sessionId });
  } catch (error) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't tell the browser about your message",
      error,
      sessionId,
    });
  }
};
