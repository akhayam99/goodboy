import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { LeadStepsFact } from './LeadStepsFact';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

export const LeadSteps = ({ sessionId, rootAgentId }: Props) => {
  const view = useAppStore((state) =>
    state.autoTreeViews[sessionId]?.find((candidate) => candidate.tree.rootAgentId === rootAgentId),
  );
  return view === undefined ? null : <LeadStepsFact sessionId={sessionId} view={view} />;
};
