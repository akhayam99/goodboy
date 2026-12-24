import { useMemo } from 'react';
import type {
  Agent,
  AgentId,
  Message,
  SessionId,
  TelemetryRecord,
  TurnEvent,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { lastHumanInputMsOf } from '../../../session/timeline/lastHumanInputMsOf';
import { leadSpendOf, type LeadSpend } from '../../../session/timeline/leadSpendOf';
import { useSessionRunHistory } from '../../../../shared/hooks/useSessionRunHistory';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly isLead?: boolean;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_TELEMETRY: ReadonlyArray<TelemetryRecord> = [];
const NO_MESSAGES: ReadonlyArray<Message> = [];
const NO_EVENTS: ReadonlyArray<TurnEvent> = [];

export const useAgentSpend = ({ sessionId, agentId, isLead = false }: Params): LeadSpend => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId] ?? NO_TELEMETRY);
  const sinceMs = useAppStore((state) =>
    isLead
      ? lastHumanInputMsOf({
          events: state.transcripts[agentId] ?? NO_EVENTS,
          messages: state.messages[sessionId] ?? NO_MESSAGES,
          agentId,
        })
      : null,
  );
  const agentRunHistory = useSessionRunHistory({ sessionId });
  return useMemo(
    () =>
      leadSpendOf({
        records: telemetry,
        agents,
        agentRunHistory,
        agentId,
        sinceMs,
      }),
    [agentId, agentRunHistory, agents, sinceMs, telemetry],
  );
};
