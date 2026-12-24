import { MetaRow, cn } from '@goodboy/ui';
import type { Agent, PlanWithCount, SessionArtifact } from '@goodboy/types';
import { RelativeTime } from '../../../../shared/components/RelativeTime';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
import { providerIdOf } from '../../../../shared/utils/providerIdOf';
import { formatDateTime } from '../../../../shared/utils/time/formatDateTime';
import { planConsumerLabel, resolvePlanConsumer } from '../../../../shared/utils/planConsumer';
import { modelLabel } from '../../../chat/utils/chat-constants';

type Props = {
  readonly artifact: SessionArtifact;
  readonly plan: PlanWithCount | null;
  readonly agents: ReadonlyArray<Agent>;
  readonly onOpenAgent: (agent: Agent) => void;
};

const LINK_CLASS =
  'min-w-0 truncate text-foreground underline decoration-border-soft underline-offset-3 hover:decoration-foreground';

export const ArtifactShellMeta = ({ artifact, plan, agents, onOpenAgent }: Props) => {
  const creator = agents.find((agent) => agent.id === artifact.agentId) ?? null;
  const routing = useAgentRouting({ agent: creator });
  const lastConsumer = plan?.lastConsumer ?? null;
  const consumer =
    plan === null || lastConsumer === null || plan.consumptionCount === 0
      ? null
      : resolvePlanConsumer({
          agentId: lastConsumer.agentId,
          agentName: lastConsumer.name,
          agents,
        });
  const model = routing?.model ?? null;

  return (
    <MetaRow
      items={[
        creator === null ? (
          <span key="creator">A removed agent</span>
        ) : (
          <button
            key="creator"
            type="button"
            className={LINK_CLASS}
            onClick={() => onOpenAgent(creator)}
            data-testid="artifact-creator"
          >
            {creator.name}
          </button>
        ),
        model === null ? null : (
          <span key="model">
            {modelLabel(model, providerIdOf({ value: routing?.provider ?? null }))}
          </span>
        ),
        artifact.kind === 'wireframe' ? null : <span key="revision">v{artifact.revision}</span>,
        <span key="created" className="tabular-nums">
          <RelativeTime
            iso={artifact.createdAt}
            title={formatDateTime({ at: artifact.createdAt, hasYear: true })}
          />
        </span>,
        consumer === null || plan === null ? null : (
          <span key="consumer" className={cn(consumer.isDeleted && 'line-through')}>
            {planConsumerLabel({ name: consumer.name, count: plan.consumptionCount })}
          </span>
        ),
      ]}
    />
  );
};
