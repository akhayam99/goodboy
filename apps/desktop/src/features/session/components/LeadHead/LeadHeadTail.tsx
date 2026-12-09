import type { Agent, Session } from '@goodboy/types';
import { DockStopButton } from '../../../../shared/components/DockStopButton';
import { SessionLimitSetting } from './SessionLimitSetting';
import type { ConversationStop } from '../../../../shared/types/conversationStop';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { leadSpendRowsOf } from '../../glance/leadSpendRowsOf';
import { useAgentSpend } from '../../hooks/useAgentSpend';
import { agentHeaderOmitOf } from '../AgentDetailPane/agentHeaderOmitOf';
import { AgentHeaderActions } from '../AgentHeaderActions';
import { LeadAgentsChip } from '../LeadPage/LeadAgents/LeadAgentsChip';
import { LeadReplyLength } from './LeadReplyLength';
import { LeadSpendChip } from './LeadSpendChip';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView | null;
  readonly stop: ConversationStop | null;
  readonly onDeleted: () => void;
};

export const LeadHeadTail = ({ session, agent, view, stop, onDeleted }: Props) => {
  const spend = useAgentSpend({ sessionId: session.id, agentId: agent.id, isLead: true });
  const figures = leadSpendRowsOf({ spend });
  return (
    <>
      {stop === null ? null : <DockStopButton stop={stop} />}
      <LeadAgentsChip sessionId={session.id} rootAgentId={agent.id} />
      {view === null || view.budget === null ? (
        <SessionLimitSetting sessionId={session.id} chipText={figures.chip} />
      ) : (
        <LeadSpendChip
          session={session}
          treeId={view.tree.id}
          facts={view.budget}
          figures={figures}
        />
      )}
      <AgentHeaderActions
        key={agent.id}
        agent={agent}
        sessionId={session.id}
        hasStateButton={false}
        omit={agentHeaderOmitOf({ isAutoRoot: true })}
        menuLead={<LeadReplyLength session={session} agent={agent} />}
        onDeleted={onDeleted}
      />
    </>
  );
};
