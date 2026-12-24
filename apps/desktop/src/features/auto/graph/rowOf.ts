import { autoRefusalUserReason } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import {
  agentRoutingOf,
  type AgentRouting,
} from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import { agentStateOf } from '../../workTreeModel/agentStateOf';
import { delegationClosedOf } from '../delegationClosedOf';
import { textField } from '../chat/readJson';
import { taskTitleOf } from '../taskTitleOf';
import type { GraphNode } from './graphNode';
import type { GraphNumber } from './numbersOf';
import { nounOfRole } from './nounOfRole';
import type { RunParents } from './runParentsOf';
import type {
  RunGraphNote,
  RunGraphRow,
  RunGraphStartedBy,
  RunGraphStateKey,
} from './runGraphTypes';
import { stateKeyOf } from './stateKeyOf';
import { requestIndexOf } from './requestIndexOf';
import { storyOf } from './storyOf';

export type RowContext = Readonly<{
  numbers: ReadonlyMap<string, GraphNumber>;
  parents: RunParents;
  keyByDelegationId: ReadonlyMap<string, string>;
  replacedByKeyOf: ReadonlyMap<string, string>;
  notesByDelegationId: ReadonlyMap<string, ReadonlyArray<RunGraphNote>>;
  deliveredDelegationIds: ReadonlySet<string>;
  boundaries: ReadonlyArray<number>;
  turnByAgentId: Readonly<Record<AgentId, TurnState | undefined>>;
  openQuestionsByAgentId: Readonly<Record<AgentId, ReadonlyArray<OpenQuestion> | undefined>>;
  spendByAgentId: ReadonlyMap<AgentId, number>;
  routingByAgentId: ReadonlyMap<AgentId, AgentRouting>;
  gitlabHosts: ReadonlyArray<string>;
  endedAgentIds: ReadonlySet<AgentId>;
}>;

type Params = {
  readonly node: GraphNode;
  readonly context: RowContext;
};

const SETTLED_KEYS: ReadonlyArray<RunGraphStateKey> = ['done', 'skipped', 'refused', 'stopped'];
const READ_KEYS: ReadonlyArray<RunGraphStateKey> = ['failed', 'blocked', 'timed_out'];

type StartedParams = {
  readonly node: GraphNode;
  readonly context: RowContext;
  readonly replacesKey: string | null;
};

const startedByOf = ({ node, context, replacesKey }: StartedParams): RunGraphStartedBy => {
  const own = context.numbers.get(node.key);
  const parentKey = own?.parentKey ?? null;
  const runId = node.spawnRunId;
  const readKeys = runId === null ? [] : context.parents.readKeysOf({ runId });
  const readNumbers = [...new Set(readKeys)].flatMap((key) => {
    const found = context.numbers.get(key);
    return found === undefined ? [] : [found.number];
  });
  return {
    source: node.source,
    atMs: node.createdAt,
    runId,
    parentNumber: parentKey === null ? null : (context.numbers.get(parentKey)?.number ?? null),
    readResultNumbers: readNumbers,
    isAfterMessage: runId !== null && context.parents.isMessageOnlyWake({ runId }),
    replacesNumber:
      replacesKey === null ? null : (context.numbers.get(replacesKey)?.number ?? null),
  };
};

type ReplacesParams = {
  readonly root: AutoDelegation;
  readonly keyByDelegationId: ReadonlyMap<string, string>;
};

const replacesKeyOf = ({ root, keyByDelegationId }: ReplacesParams): string | null => {
  const target = textField({ source: root.request, key: 'replaces' });
  return target === null ? null : (keyByDelegationId.get(target) ?? null);
};

type AgentRowParams = {
  readonly node: GraphNode;
  readonly agent: Agent;
  readonly context: RowContext;
};

const agentRowOf = ({ node, agent, context }: AgentRowParams): RunGraphRow => {
  const own = context.numbers.get(node.key);
  const root = node.attempts[0];
  const latest = node.attempts[node.attempts.length - 1] ?? null;
  const state = agentStateOf({
    agent,
    turn: context.turnByAgentId[agent.id],
    openQuestions: context.openQuestionsByAgentId[agent.id] ?? [],
    isEnded: context.endedAgentIds.has(agent.id),
  });
  const stateKey = stateKeyOf({ state, delegation: latest });
  const role = root?.role ?? agent.kind ?? 'generic';
  const noun = nounOfRole({ role });
  const replacesKey =
    root === undefined
      ? null
      : replacesKeyOf({ root, keyByDelegationId: context.keyByDelegationId });
  const startedBy = startedByOf({ node, context, replacesKey });
  const isDelivered = latest !== null && context.deliveredDelegationIds.has(latest.id);
  const isSettled =
    SETTLED_KEYS.includes(stateKey) || (READ_KEYS.includes(stateKey) && isDelivered);
  return {
    key: node.key,
    kind: 'agent',
    number: own?.number ?? '',
    depth: own?.depth ?? 0,
    parentKey: own?.parentKey ?? null,
    agentId: agent.id,
    delegationId: root?.id ?? null,
    role,
    noun,
    title:
      (root === undefined ? null : taskTitleOf({ request: root.request })) ??
      (root === undefined ? agent.name : noun),
    state,
    stateKey,
    stateWord: state.word,
    closedAs: latest === null ? null : (delegationClosedOf({ delegation: latest })?.as ?? null),
    outcome: latest?.outcome ?? null,
    createdAt: node.createdAt,
    settledAt: latest?.settledAt ?? null,
    requestIndex: requestIndexOf({ boundaries: context.boundaries, at: node.createdAt }),
    isSettled,
    replacesKey,
    replacedByKey: root === undefined ? null : (context.replacedByKeyOf.get(node.key) ?? null),
    refusal: null,
    notes: root === undefined ? [] : (context.notesByDelegationId.get(root.id) ?? []),
    story: storyOf({
      attempts: node.attempts,
      agent,
      routing:
        context.routingByAgentId.get(agent.id) ??
        agentRoutingOf({
          agent,
          delegations: node.attempts,
          runHistory: [],
          records: [],
          liveRouting: {},
        }),
      stateWord: state.word,
      spendUsd: context.spendByAgentId.get(agent.id) ?? null,
      startedBy,
      gitlabHosts: context.gitlabHosts,
    }),
  };
};

type RefusalRowParams = {
  readonly node: GraphNode;
  readonly context: RowContext;
};

const refusalRowOf = ({ node, context }: RefusalRowParams): RunGraphRow | null => {
  const refusal = node.refusal;
  if (refusal === null) {
    return null;
  }
  const own = context.numbers.get(node.key);
  const role = refusal.roles[0] ?? 'generic';
  const noun = nounOfRole({ role });
  const startedBy = startedByOf({ node, context, replacesKey: null });
  return {
    key: node.key,
    kind: 'refusal',
    number: own?.number ?? '',
    depth: own?.depth ?? 0,
    parentKey: own?.parentKey ?? null,
    agentId: null,
    delegationId: null,
    role,
    noun,
    title: noun,
    state: null,
    stateKey: 'refused',
    stateWord: 'Refused',
    closedAs: null,
    outcome: null,
    createdAt: node.createdAt,
    settledAt: node.createdAt,
    requestIndex: requestIndexOf({ boundaries: context.boundaries, at: node.createdAt }),
    isSettled: true,
    replacesKey: null,
    replacedByKey: null,
    refusal: {
      action: refusal.action,
      code: refusal.code,
      reason: autoRefusalUserReason({ code: refusal.code }),
    },
    notes: [],
    story: storyOf({
      attempts: [],
      agent: null,
      routing: null,
      stateWord: 'Refused',
      spendUsd: null,
      startedBy,
      gitlabHosts: context.gitlabHosts,
    }),
  };
};

export const rowOf = ({ node, context }: Params): RunGraphRow | null => {
  if (node.kind === 'refusal') {
    return refusalRowOf({ node, context });
  }
  return node.agent === null ? null : agentRowOf({ node, agent: node.agent, context });
};
