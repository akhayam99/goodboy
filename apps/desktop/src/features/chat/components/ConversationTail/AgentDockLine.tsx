import type { Agent, SessionId } from '@goodboy/types';
import { DockStateLine } from '../../../../shared/components/DockStateLine';
import type { GlanceState } from '../../../session/glance/glanceOf';
import { useConversationAsks } from '../../../../store/hooks/useConversationAsks';
import { useConversationGlance } from '../../../../store/hooks/useConversationGlance';
import { useStoppedAnswer } from '../../../../store/hooks/useStoppedAnswer';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

const SAID_ELSEWHERE: ReadonlySet<GlanceState> = new Set<GlanceState>(['running', 'stopped']);

export const AgentDockLine = ({ sessionId, agent }: Props) => {
  const glance = useConversationGlance({ sessionId, agent, autoView: null });
  const { permissions, questions } = useConversationAsks({ sessionId, agentId: agent.id });
  const stopped = useStoppedAnswer({ agentId: agent.id });
  const hasAsk = permissions.length > 0 || questions.length > 0;
  if (hasAsk || stopped !== null || glance.sentence === '' || SAID_ELSEWHERE.has(glance.state)) {
    return null;
  }
  return (
    <div data-dock-word={glance.word}>
      <DockStateLine state={glance.state} tone={glance.tone} sentence={glance.sentence} />
    </div>
  );
};
