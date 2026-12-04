import { useEffect } from 'react';
import { brandId, type AgentId, type TelemetryRecordId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { AUTO_SESSION, IMPLEMENTER_ID } from '../../u24/autoSceneSeed';
import { RunPageScene } from '../run-page/RunPageScene';
import { AGENT_COSTS_USD, agentTreeSceneOf, runIdOf } from './agentTreeSceneOf';

type Props = {
  readonly theme: 'dark' | 'light';
  readonly shownAgentId?: AgentId;
};

export const AgentTreeScene = ({ theme, shownAgentId = IMPLEMENTER_ID }: Props) => {
  useEffect(() => {
    useAppStore.setState({
      sessionTelemetry: {
        [AUTO_SESSION.id]: Object.entries(AGENT_COSTS_USD).map(([agentId, cost]) => ({
          id: brandId<TelemetryRecordId>({ value: `mock-tree-telemetry-${agentId}` }),
          runId: runIdOf({ agentId: brandId<AgentId>({ value: agentId }) }),
          sessionId: AUTO_SESSION.id,
          kind: 'turn',
          provider: 'anthropic',
          model: 'claude-sonnet-5',
          recordedAt: AUTO_SESSION.updatedAt,
          inputTokens: 12_000,
          outputTokens: 2_400,
          estimatedCostUsd: cost,
        })),
      },
    });
  }, []);
  return (
    <RunPageScene
      state="working"
      theme={theme}
      isLead
      extend={agentTreeSceneOf}
      shownAgentId={shownAgentId}
    />
  );
};
