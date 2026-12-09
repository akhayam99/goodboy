import type { Agent, Session } from '@goodboy/types';
import { useCommentRunHeads } from '../../hooks/useCommentRunHeads';
import { AgentDetailPane } from '../AgentDetailPane';
import { CommentRunOriginLine } from './CommentRunOriginLine';
import { LeadAgents } from './LeadAgents';
import { LeadSteps } from './LeadSteps';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly shownAgent?: Agent;
  readonly isChatActive: boolean;
  readonly onBack: () => void;
};

export const LeadPage = ({ session, agent, shownAgent = agent, isChatActive, onBack }: Props) => {
  const isRunShown = shownAgent.id === agent.id;
  const heads = useCommentRunHeads({ sessionId: session.id, agent });
  return (
    <div
      data-lead-page={agent.id}
      data-shown-agent={shownAgent.id}
      className="flex min-h-0 min-w-0 flex-1"
    >
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {isRunShown ? (
          <AgentDetailPane
            key={agent.id}
            session={session}
            agent={agent}
            isChatActive={isChatActive}
            onBack={onBack}
            headOrigin={
              heads.length === 0 ? null : (
                <CommentRunOriginLine sessionId={session.id} agent={agent} heads={heads} />
              )
            }
            context={
              <>
                <LeadAgents sessionId={session.id} rootAgentId={agent.id} />
                <LeadSteps sessionId={session.id} rootAgentId={agent.id} />
              </>
            }
          />
        ) : (
          <AgentDetailPane
            key={shownAgent.id}
            session={session}
            agent={shownAgent}
            isChatActive={isChatActive}
            onBack={onBack}
          />
        )}
      </div>
    </div>
  );
};
