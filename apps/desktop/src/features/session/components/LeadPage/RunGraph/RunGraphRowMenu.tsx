import type { ReactNode } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { ObjectMenuTrigger } from '../../../../actions/ObjectMenuTrigger';
import type { ObjectMenuTrigger as ObjectMenuTriggerHandlers } from '../../../../actions/types';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly rowKey: string;
  readonly children: (menu: ObjectMenuTriggerHandlers | null) => ReactNode;
};

export const RunGraphRowMenu = ({ sessionId, agentId, rowKey, children }: Props) => (
  <ObjectMenuTrigger
    target={agentId === null ? null : { kind: 'agent', sessionId, agentId }}
    anchorKey={`graph:${rowKey}`}
  >
    {children}
  </ObjectMenuTrigger>
);
