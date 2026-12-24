import type { MenuEntry } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import type { RunGraph } from '../../../auto/graph/runGraphTypes';
import { openAgentStory } from '../../openAgentStory';
import { openLeadTurn } from '../../openLeadTurn';

type Params = {
  readonly sessionId: SessionId;
  readonly leadAgentId: AgentId;
  readonly agentId: AgentId;
  readonly graph: RunGraph;
};

export const leadLinksOf = ({
  sessionId,
  leadAgentId,
  agentId,
  graph,
}: Params): ReadonlyArray<MenuEntry> => {
  const rowKey = graph.rowKeyByAgentId.get(agentId);
  const row = rowKey === undefined ? undefined : graph.rowByKey.get(rowKey);
  if (row === undefined) {
    return [];
  }
  const { source, runId } = row.story.startedBy;
  const graphLink: MenuEntry = {
    kind: 'item',
    key: 'show-in-graph',
    label: 'Show in graph',
    icon: CONCEPT_ICONS.history,
    onSelect: () => openAgentStory({ sessionId, leadAgentId, storyAgentId: agentId }),
  };
  if (source === 'adopted' || runId === null) {
    return [graphLink];
  }
  return [
    graphLink,
    {
      kind: 'item',
      key: 'show-in-lead-chat',
      label: 'Show in Lead chat',
      icon: CONCEPT_ICONS.chat,
      onSelect: () => openLeadTurn({ sessionId, leadAgentId, runId }),
    },
  ];
};
