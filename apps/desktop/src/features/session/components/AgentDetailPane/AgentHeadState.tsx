import { StatusDot } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { HeadClock } from './HeadClock';
import { useAgentGlance } from './useAgentGlance';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
};

export const AgentHeadState = ({ session, agent }: Props) => {
  const glance = useAgentGlance({ session, agent });
  const startedAt = useAppStore((state) => {
    const turn = state.agentTurnState[agent.id];
    return turn?.kind === 'running' ? turn.startedAt : null;
  });
  return (
    <>
      <span data-head-state="" className="flex shrink-0 items-center gap-tight">
        <StatusDot tone={glance.tone} size="sm" pulsing={glance.isLive} />
        <span>{glance.word}</span>
      </span>
      {glance.isLive && startedAt !== null ? <HeadClock startedAt={startedAt} /> : null}
    </>
  );
};
