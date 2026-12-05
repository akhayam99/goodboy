import { useMemo, type ReactNode, type RefCallback } from 'react';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { autoChildStatusOf } from '../../../auto/autoChildStatusOf';
import { delegationGlanceOf } from '../../glance/delegationGlanceOf';
import { useAgentSpend } from '../../hooks/useAgentSpend';
import { spendTextOf } from '../../glance/spendTextOf';
import { useConversationGlance } from '../../../../store/hooks/useConversationGlance';
import { AgentRunRoute } from '../RunRoute/AgentRunRoute';
import { AgentSettingsLine } from '../AgentSettingsLine';
import { RunGlanceLine } from '../RunGlanceLine';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly asksSlotRef: RefCallback<HTMLElement>;
  readonly isInHead?: boolean;
  readonly trailing?: ReactNode;
};

export const AgentRunSettings = ({
  session,
  agent,
  asksSlotRef,
  isInHead = false,
  trailing = null,
}: Props) => {
  const agentSpend = useAgentSpend({ sessionId: session.id, agentId: agent.id });
  const conversationGlance = useConversationGlance({
    sessionId: session.id,
    agent,
    autoView: null,
  });
  const views = useAppStore((state) => state.autoTreeViews[session.id]);
  const childStatus = useMemo(() => autoChildStatusOf({ views, agent }), [views, agent]);
  const glance =
    childStatus === null ? conversationGlance : delegationGlanceOf({ status: childStatus });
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
      isInHead={isInHead}
      trailing={trailing}
    />
  );
};
