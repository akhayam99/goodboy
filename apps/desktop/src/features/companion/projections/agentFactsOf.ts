import { catalogModelForId } from '@goodboy/core/providers';
import { formatUsd } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { agentRoutingOf } from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import { providerIdOf } from '../../../shared/utils/providerIdOf';
import { formatSpan } from '../../../shared/utils/time/formatSpan';
import { agentOwnSpendById } from '../../../shared/utils/agentOwnSpendById';
import { agentEndOf } from './agentEndOf';
import { agentRunIdsOf } from './agentRunIdsOf';
import type { WorkspaceScope } from './workspaceScope';

type Params = {
  readonly scope: Pick<WorkspaceScope, 'telemetry' | 'agentRunHistory' | 'runRouting' | 'trees'>;
  readonly sessionId: string;
  readonly agent: Agent;
  readonly now: number;
};

export type AgentFacts = {
  readonly model: string | null;
  readonly spendText: string | null;
  readonly timeText: string | null;
};

export const agentFactsOf = ({ scope, sessionId, agent, now }: Params): AgentFacts => {
  const runIds = agentRunIdsOf({ scope, agent });
  const records = (scope.telemetry[sessionId] ?? []).filter((record) => runIds.has(record.runId));
  const routing = agentRoutingOf({
    agent,
    delegations: (scope.trees[sessionId] ?? []).flatMap((view) => view.delegations),
    runHistory: scope.agentRunHistory?.[agent.id] ?? [],
    records,
    liveRouting: scope.runRouting?.[agent.id] ?? {},
  });
  const provider = providerIdOf({ value: routing.provider });
  const model =
    provider === null || routing.model === null
      ? null
      : (catalogModelForId({ provider, modelId: routing.model })?.key ?? null);
  const hasSpend = records.some((record) => record.kind !== 'summarizer');
  const spend =
    agentOwnSpendById({
      records,
      agents: [agent],
      agentRunHistory: scope.agentRunHistory ?? {},
    }).get(agent.id) ?? 0;
  const span =
    agent.startedAt === undefined
      ? ''
      : formatSpan({ from: agent.startedAt, to: agentEndOf({ agent, now }) });
  return {
    model: model ?? routing.model,
    spendText: hasSpend ? formatUsd(spend) : null,
    timeText: span === '' ? null : span,
  };
};
