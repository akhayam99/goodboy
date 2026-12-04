import type { Agent, Session } from '@goodboy/types';
import { AgentDetailPane } from '../AgentDetailPane';
import { CommentRunSources } from './CommentRunSources';
import { LeadHeaderWord } from './LeadHeaderWord';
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
                <CommentRunSources sessionId={session.id} agent={agent} />
                <LeadSteps sessionId={session.id} rootAgentId={agent.id} />
              </>
            }
            headerState={<LeadHeaderWord sessionId={session.id} rootAgentId={agent.id} />}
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
