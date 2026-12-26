import type { Agent, SessionId } from '@goodboy/types';
import { useAutoTreeViews } from '../useAutoTreeViews';
import { LeadChatUnderTest } from './LeadChatUnderTest';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgent: Agent;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const LeadChatFromStore = ({ sessionId, rootAgent, onOpenArtifact }: Props) => {
  const views = useAutoTreeViews({ sessionId });
  const view = views.find((candidate) => candidate.tree.rootAgentId === rootAgent.id);
  return view === undefined ? null : (
    <LeadChatUnderTest view={view} rootAgent={rootAgent} onOpenArtifact={onOpenArtifact} />
  );
};
