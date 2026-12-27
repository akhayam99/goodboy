import type { Agent, Session } from '@goodboy/types';
import { useCommentRunHeads } from '../../hooks/useCommentRunHeads';
import { useRunView } from '../../hooks/useRunView';
import { AgentDetailPane } from '../AgentDetailPane';
import { CommentRunOriginLine } from './CommentRunOriginLine';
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
  const { isAgents } = useRunView({ agentId: agent.id });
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
            context={
              <>
                {heads.length === 0 ? null : (
                  <CommentRunOriginLine sessionId={session.id} agent={agent} heads={heads} />
                )}
                {isAgents ? null : <LeadSteps sessionId={session.id} rootAgentId={agent.id} />}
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
