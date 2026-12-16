import type { AgentId } from '@goodboy/types';
import type { AgentEventPart } from './agentEventTypes';

type Params = {
  readonly agentId: AgentId;
};

export const leadPartOf = ({ agentId }: Params): AgentEventPart => ({
  kind: 'agent',
  noun: 'Lead',
  number: null,
  rowKey: null,
  agentId,
});
