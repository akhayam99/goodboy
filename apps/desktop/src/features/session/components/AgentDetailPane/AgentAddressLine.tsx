import { Button } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { agentAddressOf } from '../../../auto/graph/agentAddressOf';
import { headStartedByOf } from '../../../auto/graph/headStartedByOf';
import { openAgentStory } from '../../openAgentStory';
import { openLeadTurn } from '../../openLeadTurn';
import { useRunGraph } from '../../../../shared/hooks/useRunGraph';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView;
};

export const AgentAddressLine = ({ session, agent, view }: Props) => {
  const leadAgentId = view.tree.rootAgentId;
  const { graph } = useRunGraph({ sessionId: session.id, rootAgentId: leadAgentId, view });
  const address = agentAddressOf({ graph, agentId: agent.id });
  const row = address === null ? undefined : graph.rowByKey.get(address.rowKey);
  if (address === null || row === undefined) {
    return null;
  }
  const started = headStartedByOf({ row, graph });
  const runId = started?.runId ?? null;
  return (
    <span data-agent-address={address.number} className="flex min-w-0 items-center gap-default">
      <span className="shrink-0 text-strong text-foreground">{address.label}</span>
      {started === null ? null : (
        <span className="min-w-0 truncate">{`Started by ${started.text}`}</span>
      )}
      <Button
        variant="quiet"
        size="xs"
        intent={actionIntentOf({ verb: 'show' })}
        onClick={() =>
          openAgentStory({ sessionId: session.id, leadAgentId, storyAgentId: agent.id })
        }
      >
        Show in graph
      </Button>
      {runId === null ? null : (
        <Button
          variant="quiet"
          size="xs"
          intent={actionIntentOf({ verb: 'open' })}
          onClick={() => openLeadTurn({ sessionId: session.id, leadAgentId, runId })}
        >
          Open in chat
        </Button>
      )}
    </span>
  );
};
