import type { AgentId, Message, TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly messages: ReadonlyArray<Message>;
  readonly agentId: AgentId;
};

type HumanInputParams = {
  readonly event: TurnEvent;
};

const isHumanInput = ({ event }: HumanInputParams): boolean =>
  (event.kind === 'user_text' && event.deliveredBy == null) || event.kind === 'operator_text';

const firstRequestMsOf = ({ messages, agentId }: Omit<Params, 'events'>): number | null => {
  let earliest: number | null = null;
  for (const message of messages) {
    if (message.agentId !== agentId || message.role !== 'user') {
      continue;
    }
    const at = Date.parse(message.createdAt);
    if (Number.isFinite(at) && (earliest === null || at < earliest)) {
      earliest = at;
    }
  }
  return earliest;
};

export const lastHumanInputMsOf = ({ events, messages, agentId }: Params): number | null => {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event === undefined || !isHumanInput({ event })) {
      continue;
    }
    const at = Date.parse(event.at);
    if (Number.isFinite(at)) {
      return at;
    }
  }
  return firstRequestMsOf({ messages, agentId });
};
