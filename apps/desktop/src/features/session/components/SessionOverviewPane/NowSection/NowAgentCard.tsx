import { FactCard, formatTokens } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useAgentRouting } from '../../../../../shared/hooks/useAgentRouting';
import { NAMES } from '../../../../../shared/utils/names';
import { modelLineOf } from '../../../../providers/modelLine/modelLineOf';
import { activeUsageOf } from '../../../activeUsageOf';
import { contextFillOf } from '../../../contextFillOf';
import { AgentWho } from '../AgentWho';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly name: string;
};

export const NowAgentCard = ({ sessionId, agentId, name }: Props) => {
  const agent = useAppStore(
    (state) => (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId) ?? null,
  );
  const runIds = useAppStore((state) => state.agentRunHistory[agentId]);
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId] ?? EMPTY_ARRAY);
  const routing = useAgentRouting({ agent });
  const who = (
    <span className="flex shrink-0">
      <AgentWho sessionId={sessionId} agentId={agentId} name={null} />
    </span>
  );
  if (agent === null) {
    return who;
  }
  const model = modelLineOf({
    provider: routing?.provider ?? null,
    model: routing?.model ?? null,
    effort: null,
  });
  const fill = contextFillOf({ usage: activeUsageOf({ agent, runIds, telemetry }) });
  return (
    <FactCard
      card={{
        title: name,
        facts: [
          ...(model === null ? [] : [{ label: 'Model', value: model.name }]),
          {
            label: NAMES.contextWindow,
            value:
              fill === null
                ? 'Not reported yet'
                : `${formatTokens(fill.tokens)} of ${formatTokens(fill.window)} · ${fill.percent}%`,
          },
        ],
      }}
    >
      {who}
    </FactCard>
  );
};
