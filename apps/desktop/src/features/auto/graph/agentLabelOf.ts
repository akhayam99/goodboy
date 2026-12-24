import type { Agent, AgentId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { descendantAgentsOf } from '../../session/descendantAgentsOf';
import { addressLabelOf } from './addressLabelOf';
import { graphNumbersOf } from './graphNumbersOf';
import { nodesOf } from './nodesOf';
import { nounOfRole } from './nounOfRole';

type BuildParams = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
};

type Params = BuildParams & {
  readonly agentId: AgentId;
};

type Labels = ReadonlyMap<AgentId, string>;

type Cached = Readonly<{
  agents: ReadonlyArray<Agent>;
  labels: Labels;
}>;

const cache = new WeakMap<AutoTreeView, Cached>();

const labelsOf = ({ view, agents }: BuildParams): Labels => {
  const { nodes } = nodesOf({
    view,
    agents: descendantAgentsOf({ agents, rootId: view.tree.rootAgentId }),
  });
  const { numbers } = graphNumbersOf({ view, nodes });
  return new Map(
    nodes.flatMap((node): ReadonlyArray<readonly [AgentId, string]> => {
      if (node.agent === null) {
        return [];
      }
      const noun = nounOfRole({ role: node.attempts[0]?.role ?? node.agent.kind ?? 'generic' });
      const number = numbers.get(node.key)?.number ?? null;
      return [[node.agent.id, addressLabelOf({ noun, number })]];
    }),
  );
};

export const agentLabelOf = ({ view, agents, agentId }: Params): string | null => {
  const known = cache.get(view);
  if (known !== undefined && known.agents === agents) {
    return known.labels.get(agentId) ?? null;
  }
  const labels = labelsOf({ view, agents });
  cache.set(view, { agents, labels });
  return labels.get(agentId) ?? null;
};
