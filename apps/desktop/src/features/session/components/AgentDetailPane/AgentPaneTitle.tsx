import type { Agent, Session } from '@goodboy/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { AgentTitle } from './AgentTitle';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly brief: string | null;
};

export const AgentPaneTitle = ({ session, agent, brief }: Props) => {
  const headerMenu = useObjectMenuTrigger({
    target: { kind: 'agent', sessionId: session.id, agentId: agent.id },
    anchorKey: `agent-header:${agent.id}`,
  });
  return (
    <span
      className="flex min-w-0 items-center"
      onContextMenu={headerMenu.onContextMenu}
      onKeyDown={headerMenu.onKeyDown}
    >
      <AgentTitle agent={agent} sessionId={session.id} brief={brief} />
    </span>
  );
};
