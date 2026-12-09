import { DrawerFrame } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { LeadAgentsRows } from './LeadAgentsRows';
import { useLeadAgents } from './useLeadAgents';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly onClose: () => void;
};

export const LeadAgentsDrawer = ({ sessionId, rootAgentId, onClose }: Props) => {
  const agents = useLeadAgents({ sessionId, rootAgentId });
  return (
    <DrawerFrame
      title="Agents"
      icon={CONCEPT_ICONS.agents}
      iconClassName="text-muted-foreground"
      count={agents.length}
      onClose={onClose}
    >
      {agents.length === 0 ? (
        <p className="text-meta text-muted-foreground">No agents for now.</p>
      ) : (
        <LeadAgentsRows sessionId={sessionId} agents={agents} isGrouped />
      )}
    </DrawerFrame>
  );
};
