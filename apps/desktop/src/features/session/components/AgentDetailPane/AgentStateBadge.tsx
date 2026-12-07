import { StatusDot } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useAgentGlance } from './useAgentGlance';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
};

export const AgentStateBadge = ({ session, agent }: Props) => {
  const glance = useAgentGlance({ session, agent });
  return (
    <StatusDot
      tone={glance.tone}
      size="sm"
      pulsing={glance.isLive}
      ariaLabel={glance.word}
      title={glance.word}
    />
  );
};
