import { useMemo } from 'react';
import type { Agent, AgentId, Message, SessionId, TelemetryRecord } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { lastUserMessageMsOf } from '../../timeline/lastUserMessageMsOf';
import { leadSpendOf, type LeadSpend } from '../../timeline/leadSpendOf';
import { useSessionRunHistory } from '../../../../shared/hooks/useSessionRunHistory';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly isLead?: boolean;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_TELEMETRY: ReadonlyArray<TelemetryRecord> = [];
const NO_MESSAGES: ReadonlyArray<Message> = [];

export const useAgentSpend = ({ sessionId, agentId, isLead = false }: Params): LeadSpend => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId] ?? NO_TELEMETRY);
  const messages = useAppStore((state) => state.messages[sessionId] ?? NO_MESSAGES);
  const agentRunHistory = useSessionRunHistory({ sessionId });
  return useMemo(
    () =>
      leadSpendOf({
        records: telemetry,
        agents,
        agentRunHistory,
        agentId,
        sinceMs: isLead ? lastUserMessageMsOf({ messages, agentId }) : null,
      }),
    [agentId, agentRunHistory, agents, isLead, messages, telemetry],
  );
};
