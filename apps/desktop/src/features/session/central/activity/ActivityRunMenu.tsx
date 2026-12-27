import type { ReactNode } from 'react';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import type { ObjectMenuTrigger as ObjectMenuTriggerHandlers } from '../../../actions/types';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: string | null;
  readonly runId: string;
  readonly children: (menu: ObjectMenuTriggerHandlers | null) => ReactNode;
};

export const ActivityRunMenu = ({ sessionId, agentId, runId, children }: Props) => {
  if (agentId === null) {
    return children(null);
  }
  return (
    <ObjectMenuTrigger
      target={{ kind: 'agent', sessionId, agentId: brandId<AgentId>({ value: agentId }) }}
      anchorKey={`activity:${runId}`}
    >
      {children}
    </ObjectMenuTrigger>
  );
};
