import type { AgentId, SessionId } from '@goodboy/types';
import { readAgentQueue } from './queueStore';
import type { GetFn } from './types';

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
  agentId: AgentId;
  itemId: string;
}>;

const REDRAIN_DELAY_MS = 3_000;

const MAX_REDRAINS = 3;

const attempts = new Map<string, number>();

export const scheduleRedrain = ({ get, sessionId, agentId, itemId }: Params): void => {
  const used = attempts.get(itemId) ?? 0;
  if (used >= MAX_REDRAINS) {
    attempts.delete(itemId);
    return;
  }
  attempts.set(itemId, used + 1);
  setTimeout(() => {
    const item = readAgentQueue({ get, agentId }).find((queued) => queued.id === itemId);
    if (item === undefined) {
      attempts.delete(itemId);
      return;
    }
    void get().drainAgentQueue({ sessionId, agentId });
  }, REDRAIN_DELAY_MS);
};
