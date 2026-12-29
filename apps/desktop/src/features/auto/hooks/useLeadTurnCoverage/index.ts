import { useMemo } from 'react';
import type { Agent, AgentId, SessionId, TelemetryRecord } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useSessionRunHistory } from '../../../../shared/hooks/useSessionRunHistory';
import { runIdsUnderAgent } from '../../../../shared/utils/runIdsUnderAgent';
import { turnCoverageOf } from '../../../budget/turnCoverageOf';
import type { CoverageTurnCounts } from '../../../budget/components/spend/lib';

type Params = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_TELEMETRY: ReadonlyArray<TelemetryRecord> = [];

export const useLeadTurnCoverage = ({ sessionId, rootAgentId }: Params): CoverageTurnCounts => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId] ?? NO_TELEMETRY);
  const agentRunHistory = useSessionRunHistory({ sessionId });
  return useMemo(() => {
    const runIds = runIdsUnderAgent({ agents, agentRunHistory, agentId: rootAgentId });
    return turnCoverageOf({ records: telemetry.filter((record) => runIds.has(record.runId)) });
  }, [agentRunHistory, agents, rootAgentId, telemetry]);
};
