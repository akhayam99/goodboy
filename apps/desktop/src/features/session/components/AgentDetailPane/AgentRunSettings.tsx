import type { RefCallback } from 'react';
import type { Agent, Session } from '@goodboy/types';
import { useAgentSpend } from '../../hooks/useAgentSpend';
import { spendTextOf } from '../../../../shared/utils/spendTextOf';
import { AgentRunRoute } from '../RunRoute/AgentRunRoute';
import { AgentSettingsLine } from '../AgentSettingsLine';
import { RunGlanceLine } from '../RunGlanceLine';
import { useAgentGlance } from './useAgentGlance';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly asksSlotRef: RefCallback<HTMLElement>;
};

export const AgentRunSettings = ({ session, agent, asksSlotRef }: Props) => {
  const agentSpend = useAgentSpend({ sessionId: session.id, agentId: agent.id });
  const glance = useAgentGlance({ session, agent });
  return (
    <RunGlanceLine
      glance={{ ...glance, sentence: '' }}
      spend={spendTextOf({ spentUsd: agentSpend.runUsd })}
      settings={
        <AgentSettingsLine
          session={session}
          kind={<AgentRunRoute session={session} agentId={agent.id} />}
          asksSlotRef={asksSlotRef}
        />
      }
    />
  );
};
