import type { Agent, Session } from '@goodboy/types';
import { AgentKindChip } from '../../../../shared/components/AgentKindChip';
import { LeadRunSwitch } from '../LeadHead/LeadRunSwitch';
import { LeadHeaderWord } from '../LeadPage/LeadHeaderWord';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
};

export const LeadStateBadge = ({ session, agent }: Props) => (
  <>
    <AgentKindChip kind="auto" density="bare" />
    <LeadHeaderWord sessionId={session.id} rootAgentId={agent.id} />
    <LeadRunSwitch session={session} agentId={agent.id} />
  </>
);
