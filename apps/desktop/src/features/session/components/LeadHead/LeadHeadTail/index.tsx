import { ActionSlotSkeleton } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { agentHeaderOmitOf } from '../../AgentDetailPane/agentHeaderOmitOf';
import { AgentHeaderActions } from '../../AgentHeaderActions';
import type { ConversationStop } from '../../../../../shared/types/conversationStop';
import { leadStopEntryOf } from '../leadStopEntryOf';
import { LeadReplyLength } from '../LeadReplyLength';
import { RunViewSwitch } from '../RunViewSwitch';
import type { RunView } from '../../../hooks/useRunView';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView | null;
  readonly runView: RunView;
  readonly stop: ConversationStop | null;
  readonly onDeleted: () => void;
};

export const LeadHeadTail = ({ session, agent, view, runView, stop, onDeleted }: Props) => {
  const hasReadRuns = useAppStore((state) => state.autoTreeViews[session.id] !== undefined);
  const isRunsRead = hasReadRuns || view !== null;
  return (
    <>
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
      <AgentHeaderActions
        key={agent.id}
        agent={agent}
        sessionId={session.id}
        hasStateButton={false}
        omit={agentHeaderOmitOf()}
        menuLead={<LeadReplyLength session={session} agent={agent} />}
        links={leadStopEntryOf({ stop, isAgents: view !== null && runView.isAgents })}
        onDeleted={onDeleted}
      />
    </>
  );
};
