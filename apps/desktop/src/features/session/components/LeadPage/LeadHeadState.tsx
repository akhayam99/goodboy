import { Skeleton } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { AgentHeadState } from '../AgentDetailPane/AgentHeadState';
import { LeadHeaderWord } from './LeadHeaderWord';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
};

export const LeadHeadState = ({ session, agent }: Props) => {
  const hasReadRuns = useAppStore((state) => state.autoTreeViews[session.id] !== undefined);
  const hasRun = useAppStore(
    (state) =>
      state.autoTreeViews[session.id]?.some((view) => view.tree.rootAgentId === agent.id) === true,
  );
  if (!hasReadRuns) {
    return (
      <span role="status" aria-label="Reading the run" className="flex shrink-0 items-center">
        <Skeleton className="h-3 w-16" />
      </span>
    );
  }
  if (!hasRun) {
    return <AgentHeadState session={session} agent={agent} />;
  }
  return <LeadHeaderWord sessionId={session.id} rootAgentId={agent.id} />;
};
