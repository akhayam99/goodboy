import { ActionSlotSkeleton } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { DockStopButton } from '../../../../../shared/components/DockStopButton';
import { SessionLimitSetting } from '../SessionLimitSetting';
import type { ConversationStop } from '../../../../../shared/types/conversationStop';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { leadSpendRowsOf } from '../../../glance/leadSpendRowsOf';
import { useAgentSpend } from '../../../hooks/useAgentSpend';
import { agentHeaderOmitOf } from '../../AgentDetailPane/agentHeaderOmitOf';
import { AgentHeaderActions } from '../../AgentHeaderActions';
import { LeadReplyLength } from '../LeadReplyLength';
import { LeadSpendChip } from '../LeadSpendChip';
import { RunViewSwitch } from '../RunViewSwitch';
import type { RunView } from '../../../hooks/useRunView';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView | null;
  readonly stop: ConversationStop | null;
  readonly runView: RunView;
  readonly onDeleted: () => void;
};

export const LeadHeadTail = ({ session, agent, view, stop, runView, onDeleted }: Props) => {
  const agentSpend = useAgentSpend({ sessionId: session.id, agentId: agent.id, isLead: true });
  const figures = leadSpendRowsOf({ spend: agentSpend });
  const hasReadRuns = useAppStore((state) => state.autoTreeViews[session.id] !== undefined);
  const isRunsRead = hasReadRuns || view !== null;
  const hasBudget = view !== null && view.budget !== null;
  const spend = !isRunsRead ? (
    <ActionSlotSkeleton gateKey={`lead-spend:${agent.id}`} size="sm" words="two" />
  ) : hasBudget ? (
    <LeadSpendChip session={session} treeId={view.tree.id} facts={view.budget} figures={figures} />
  ) : (
    <SessionLimitSetting sessionId={session.id} chipText={figures.chip} />
  );
  return (
    <>
      {stop === null ? null : <DockStopButton stop={stop} />}
      {isRunsRead ? null : (
        <ActionSlotSkeleton gateKey={`lead-switch:${agent.id}`} size="sm" words="two" />
      )}
      {view === null ? null : (
        <RunViewSwitch
          isAgents={runView.isAgents}
          onChat={runView.showChat}
          onAgents={runView.showAgents}
        />
      )}
      {spend}
      <AgentHeaderActions
        key={agent.id}
        agent={agent}
        sessionId={session.id}
        hasStateButton={false}
        omit={agentHeaderOmitOf()}
        menuLead={<LeadReplyLength session={session} agent={agent} />}
        onDeleted={onDeleted}
      />
    </>
  );
};
