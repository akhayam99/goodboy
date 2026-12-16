import type { AutoReadMessage } from '../../../store/slices/auto-view/state';
import type { AgentEvent } from './agentEventTypes';
import { requestIndexOf } from './requestIndexOf';

type Params = {
  readonly messages: ReadonlyArray<AutoReadMessage>;
  readonly boundaries: ReadonlyArray<number>;
};

export const requestEventsOf = ({ messages, boundaries }: Params): ReadonlyArray<AgentEvent> =>
  messages.map((message): AgentEvent => ({
    key: `request:${message.rowId}`,
    kind: 'your_request',
    atMs: message.createdAt,
    tone: 'neutral',
    requestIndex: requestIndexOf({ boundaries, at: message.createdAt }),
    subjectKey: null,
    subjectAgentId: null,
    otherAgentIds: [],
    parts: [{ kind: 'text', text: 'You asked' }],
    detail: { kind: 'request', text: message.text },
  }));
