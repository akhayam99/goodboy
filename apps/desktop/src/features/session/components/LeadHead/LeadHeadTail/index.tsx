import { ActionSlotSkeleton } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { agentHeaderOmitOf } from '../../AgentDetailPane/agentHeaderOmitOf';
import { AgentHeaderActions } from '../../AgentHeaderActions';
import { useElementWidth } from '../../../../../shared/hooks/useElementWidth';
import type { ConversationStop } from '../../../../../shared/types/conversationStop';
import { leadPlaceEntriesOf } from '../leadPlaceEntriesOf';
import { runViewEntriesOf } from '../runViewEntriesOf';
import { leadStopEntryOf } from '../leadStopEntryOf';
import { LeadReplyLength } from '../LeadReplyLength';
import { RunViewSwitch } from '../RunViewSwitch';
import type { RunView } from '../../../hooks/useRunView';

const LEAD_HEADER_OMIT: ReadonlyArray<string> = [...agentHeaderOmitOf(), 'agent.stop'];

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
  const { ref: switchRef, width: switchWidth } = useElementWidth();
  const isSwitchFolded = switchWidth === null || switchWidth === 0;
  return (
    <>
      {isRunsRead ? null : (
        <ActionSlotSkeleton gateKey={`lead-switch:${agent.id}`} size="sm" words="two" />
      )}
      {view === null ? null : (
        <span ref={switchRef} className="@max-lg:hidden">
          <RunViewSwitch
            isAgents={runView.isAgents}
            onChat={runView.showChat}
            onAgents={runView.showAgents}
          />
        </span>
      )}
      <AgentHeaderActions
        key={agent.id}
        agent={agent}
        sessionId={session.id}
        hasStateButton={false}
        omit={LEAD_HEADER_OMIT}
        menuLead={<LeadReplyLength session={session} agent={agent} />}
        links={[
          ...(view !== null && isSwitchFolded ? runViewEntriesOf({ runView }) : []),
          ...leadPlaceEntriesOf({ sessionId: session.id, view }),
          ...leadStopEntryOf({ stop }),
        ]}
        onDeleted={onDeleted}
      />
    </>
  );
};
