import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { descendantAgentsOf } from '../../session/descendantAgentsOf';
import { attemptsOf } from './attemptsOf';
import type { GraphNode } from './graphNode';
import { refusalFoldsOf, type RefusalFolds } from './refusalFoldsOf';
import { spawnedByRunIdOf } from './spawnedByRunIdOf';

type Params = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
};

export type GraphNodes = Readonly<{
  nodes: ReadonlyArray<GraphNode>;
  folds: RefusalFolds;
  hasLead: boolean;
}>;

const ROW_ACTIONS: ReadonlyArray<string> = ['delegate', 'propose'];

const UNKNOWN_TIME = 1e15;

type AgentTimeParams = {
  readonly agent: Agent;
  readonly index: number;
};

const agentTimeOf = ({ agent, index }: AgentTimeParams): number => {
  const parsed = agent.startedAt === undefined ? Number.NaN : Date.parse(agent.startedAt);
  return Number.isFinite(parsed) ? parsed : UNKNOWN_TIME + index;
};

type DelegatedParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const delegatedIdsOf = ({ delegations }: DelegatedParams): ReadonlySet<AgentId> =>
  new Set(delegations.map((delegation) => delegation.childAgentId));

export const nodesOf = ({ view, agents }: Params): GraphNodes => {
  const agentById = new Map<AgentId, Agent>(agents.map((agent) => [agent.id, agent]));
  const rootId = view.tree.rootAgentId;
  const groups = attemptsOf({ delegations: view.delegations });
  const hasLead = view.delegations.length > 0 || (view.refusals ?? []).length > 0;
  const folds = refusalFoldsOf({
    refusals: (view.refusals ?? []).filter((refusal) => ROW_ACTIONS.includes(refusal.action)),
    roots: groups.flatMap((group) => (group[0] === undefined ? [] : [group[0]])),
  });
  const nodes: Array<GraphNode> = [];
  const keyByAgentId = new Map<AgentId, string>();
  for (const group of groups) {
    const root = group[0];
    if (root === undefined || !agentById.has(root.childAgentId)) {
      continue;
    }
    const key = `delegation:${root.id}`;
    keyByAgentId.set(root.childAgentId, key);
    nodes.push({
      key,
      kind: 'attempts',
      createdAt: root.createdAt,
      order: nodes.length,
      attempts: group,
      refusal: null,
      agent: agentById.get(root.childAgentId) ?? null,
      spawnRunId: spawnedByRunIdOf({ delegation: root }),
      fixedParentKey: null,
      isFixedParent: false,
      source: root.isAdopted ? 'adopted' : 'lead',
    });
  }
  for (const refusal of view.refusals ?? []) {
    if (!ROW_ACTIONS.includes(refusal.action) || folds.foldedIds.has(refusal.rowId)) {
      continue;
    }
    nodes.push({
      key: `refusal:${refusal.rowId}`,
      kind: 'refusal',
      createdAt: refusal.createdAt,
      order: nodes.length,
      attempts: [],
      refusal,
      agent: null,
      spawnRunId: refusal.runId,
      fixedParentKey: null,
      isFixedParent: false,
      source: 'lead',
    });
  }
  const delegated = delegatedIdsOf({ delegations: view.delegations });
  const rootAgent = agentById.get(rootId);
  if (!hasLead && rootAgent !== undefined) {
    keyByAgentId.set(rootId, `agent:${rootId}`);
    nodes.push({
      key: `agent:${rootId}`,
      kind: 'agent',
      createdAt: agentTimeOf({ agent: rootAgent, index: -1 }),
      order: nodes.length,
      attempts: [],
      refusal: null,
      agent: rootAgent,
      spawnRunId: null,
      fixedParentKey: null,
      isFixedParent: true,
      source: 'agent',
    });
  }
  const descendants = descendantAgentsOf({ agents, rootId }).filter(
    (agent) => !delegated.has(agent.id),
  );
  descendants.forEach((agent, index) => {
    keyByAgentId.set(agent.id, `agent:${agent.id}`);
    const parentId = agent.parentAgentId;
    const isUnderRoot = parentId === undefined || parentId === rootId;
    nodes.push({
      key: `agent:${agent.id}`,
      kind: 'agent',
      createdAt: agentTimeOf({ agent, index }),
      order: nodes.length,
      attempts: [],
      refusal: null,
      agent,
      spawnRunId: null,
      fixedParentKey: null,
      isFixedParent: true,
      source: isUnderRoot && hasLead && agent.sourceKind === 'open_question' ? 'answer' : 'agent',
    });
  });
  const withParents = nodes.map((node): GraphNode => {
    if (node.kind !== 'agent' || node.agent === null || node.agent.id === rootId) {
      return node;
    }
    const parentId = node.agent.parentAgentId;
    const parentKey =
      parentId === undefined || (parentId === rootId && hasLead)
        ? null
        : (keyByAgentId.get(parentId) ?? null);
    return { ...node, fixedParentKey: parentKey };
  });
  return { nodes: withParents, folds, hasLead };
};
