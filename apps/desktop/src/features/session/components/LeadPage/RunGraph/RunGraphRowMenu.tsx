import type { ReactNode } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import type { SpineMenu } from '@goodboy/ui/run-spine';
import { ObjectMenuTrigger } from '../../../../actions/ObjectMenuTrigger';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly rowKey: string;
  readonly title: string;
  readonly onOpen: () => void;
  readonly children: (menu: SpineMenu | null) => ReactNode;
};

export const RunGraphRowMenu = ({ sessionId, agentId, rowKey, title, onOpen, children }: Props) => (
  <ObjectMenuTrigger
    target={
      agentId === null
        ? { kind: 'item', facts: { name: title, openLabel: 'Show details', onOpen } }
        : { kind: 'agent', sessionId, agentId }
    }
    anchorKey={`graph:${rowKey}`}
  >
    {children}
  </ObjectMenuTrigger>
);
