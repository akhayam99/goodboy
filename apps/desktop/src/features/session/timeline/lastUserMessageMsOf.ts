import type { AgentId, Message } from '@goodboy/types';

type Params = {
  readonly messages: ReadonlyArray<Message>;
  readonly agentId: AgentId;
};

export const lastUserMessageMsOf = ({ messages, agentId }: Params): number | null => {
  let latest: number | null = null;
  for (const message of messages) {
    if (message.agentId !== agentId || message.role !== 'user') {
      continue;
    }
    const at = Date.parse(message.createdAt);
    if (Number.isFinite(at) && (latest === null || at > latest)) {
      latest = at;
    }
  }
  return latest;
};
