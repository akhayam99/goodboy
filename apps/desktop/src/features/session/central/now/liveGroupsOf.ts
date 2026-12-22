import type { Agent, AgentId, MountId, TurnState } from '@goodboy/types';
import { autoGroupOf, type AutoGroup } from '../../../auto/autoGroupOf';
import type { AgentKind } from '../../agent-kind';
import { agentStateOf } from '../../../workTreeModel/agentStateOf';
import type { RowPhase, RowState } from '../../../workTreeModel/rowState';
import { rowStatesOf } from '../../timeline/rowStatesOf';
import type { TimelineAgentEntry, TimelineTopLevelEntry } from '../../timeline/buildTimelineGroups';
import type { SessionWorkModel } from '../useSessionWorkModel';

export type LiveGroupState = 'failed' | 'waiting' | 'working';

export type LiveChild = Readonly<{
  agentId: AgentId;
  agentKind: AgentKind;
  title: string;
  phase: RowPhase;
}>;

type LiveGroupBase = Readonly<{
  id: string;
  title: string;
  state: LiveGroupState;
  mountId: MountId | null;
  startedAt: number;
}>;

export type LiveAutoGroup = LiveGroupBase &
  Readonly<{
    kind: 'auto';
    group: AutoGroup;
    counts: null;
    children: AutoGroup['children'];
  }>;

export type LiveAgentGroup = LiveGroupBase &
  Readonly<{
    kind: 'agent';
    entry: TimelineAgentEntry;
    rowState: RowState;
    counts: null;
    children: ReadonlyArray<LiveChild>;
  }>;

export type LiveGroupModel = LiveAutoGroup | LiveAgentGroup;

type Params = {
  readonly model: SessionWorkModel;
  readonly agents: ReadonlyArray<Agent>;
  readonly now: number;
};

type TimeParams = {
  readonly value: string | undefined;
};

const timeOf = ({ value }: TimeParams): number => {
  if (value === undefined) {
    return 0;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

type MountParams = {
  readonly agents: ReadonlyArray<Agent>;
};

const mountIdOf = ({ agents }: MountParams): MountId | null => {
  const ids = new Set<MountId>();
  for (const agent of agents) {
    if (agent.mountId === undefined) {
      return null;
    }
    ids.add(agent.mountId);
  }
  const [only] = [...ids];
  return ids.size === 1 && only !== undefined ? only : null;
};

type FlatParams = {
  readonly entries: ReadonlyArray<TimelineAgentEntry>;
};

const flatAgentsOf = ({ entries }: FlatParams): ReadonlyArray<Agent> =>
  entries.flatMap((entry) => [entry.agent, ...flatAgentsOf({ entries: entry.children })]);

type PhaseParams = {
  readonly phase: RowPhase;
};

const stateOfPhase = ({ phase }: PhaseParams): LiveGroupState | null => {
  switch (phase) {
    case 'running':
      return 'working';
    case 'waiting':
      return 'waiting';
    case 'failed':
      return 'failed';
    case 'queued':
    case 'done':
    case 'closed':
    case 'skipped':
      return null;
    default: {
      const exhaustive: never = phase;
      return exhaustive;
    }
  }
};

type TurnsParams = {
  readonly turnByAgentId: ReadonlyMap<string, TurnState>;
  readonly endedAgentIds: ReadonlySet<string>;
};

type ChildParams = TurnsParams & {
  readonly entry: TimelineAgentEntry;
};

const childOf = ({ entry, turnByAgentId, endedAgentIds }: ChildParams): LiveChild => ({
  agentId: entry.agent.id,
  agentKind: entry.agentKind,
  title: entry.agent.name,
  phase: agentStateOf({
    agent: entry.agent,
    turn: turnByAgentId.get(entry.agent.id) ?? null,
    openQuestions: entry.openQuestions,
    isEnded: endedAgentIds.has(entry.agent.id),
  }).row.phase,
});

type WithDescendantsParams = {
  readonly entries: ReadonlyArray<TimelineAgentEntry>;
};

type LiveChildrenParams = TurnsParams & WithDescendantsParams;

const withDescendantsOf = ({ entries }: WithDescendantsParams): ReadonlyArray<TimelineAgentEntry> =>
  entries.flatMap((entry) => [entry, ...withDescendantsOf({ entries: entry.children })]);

const liveChildrenOf = ({
  entries,
  turnByAgentId,
  endedAgentIds,
}: LiveChildrenParams): ReadonlyArray<LiveChild> =>
  withDescendantsOf({ entries })
    .map((entry) => childOf({ entry, turnByAgentId, endedAgentIds }))
    .filter(
      (child) => child.phase === 'running' || child.phase === 'waiting' || child.phase === 'failed',
    );

type AgentParams = TurnsParams & {
  readonly entry: TimelineAgentEntry;
  readonly rowState: RowState;
};

const agentGroupOf = ({
  entry,
  rowState,
  turnByAgentId,
  endedAgentIds,
}: AgentParams): LiveAgentGroup | null => {
  const state = stateOfPhase({ phase: rowState.phase });
  if (state === null) {
    return null;
  }
  return {
    kind: 'agent',
    id: entry.agent.id,
    title: entry.agent.name,
    state,
    mountId: mountIdOf({ agents: flatAgentsOf({ entries: [entry] }) }),
    startedAt: timeOf({ value: entry.agent.startedAt }),
    entry,
    rowState,
    counts: null,
    children: liveChildrenOf({ entries: entry.children, turnByAgentId, endedAgentIds }),
  };
};

type AutoParams = {
  readonly group: AutoGroup;
  readonly agents: ReadonlyArray<Agent>;
};

const autoStateOf = ({ group }: Pick<AutoParams, 'group'>): LiveGroupState | null => {
  if (group.phase === 'failed') {
    return 'failed';
  }
  if (group.phase !== 'running' && group.phase !== 'waiting') {
    return null;
  }
  if (group.isStuck) {
    return 'waiting';
  }
  return group.phase === 'waiting' ? 'waiting' : 'working';
};

type OncePerAgentParams = {
  readonly children: AutoGroup['children'];
};

const oncePerAgentOf = ({ children }: OncePerAgentParams): AutoGroup['children'] => {
  const newest = new Map<string, number>();
  children.forEach((child, index) => {
    const at = newest.get(child.agentId);
    const held = at === undefined ? undefined : children[at];
    if (held === undefined || (child.createdAt ?? 0) >= (held.createdAt ?? 0)) {
      newest.set(child.agentId, index);
    }
  });
  return children.filter((child, index) => newest.get(child.agentId) === index);
};

const autoGroupModelOf = ({ group, agents }: AutoParams): LiveAutoGroup | null => {
  const state = autoStateOf({ group });
  if (state === null) {
    return null;
  }
  const byId = new Map(agents.map((agent) => [agent.id, agent]));
  const owned = [group.rootAgentId, ...group.children.map((child) => child.agentId)].flatMap(
    (id) => {
      const agent = byId.get(id);
      return agent === undefined ? [] : [agent];
    },
  );
  return {
    kind: 'auto',
    id: group.rootAgentId,
    title: group.title ?? 'Lead',
    state,
    mountId: mountIdOf({ agents: owned }),
    startedAt: timeOf({ value: byId.get(group.rootAgentId)?.startedAt }),
    group,
    counts: null,
    children: oncePerAgentOf({ children: group.children }),
  };
};

type RowStatesParams = {
  readonly model: SessionWorkModel;
};

const rowStateByIdOf = ({ model }: RowStatesParams): ReadonlyMap<string, RowState> => {
  const states = new Map<string, RowState>();
  for (const row of rowStatesOf({
    entries: model.entries,
    shouldShowQuestions: false,
    resolveFactsByAgentId: model.resolveFactsByAgentId,
    jobFactsByAgentId: model.jobFactsByAgentId,
    autoFactsByAgentId: model.autoFactsByAgentId,
    turnByAgentId: model.turnByAgentId,
    endedAgentIds: model.endedAgentIds,
  })) {
    if (!states.has(row.id)) {
      states.set(row.id, row.rowState);
    }
  }
  return states;
};

type EntryParams = {
  readonly entry: TimelineTopLevelEntry;
  readonly rowState: RowState;
  readonly model: SessionWorkModel;
};

const groupOfEntry = ({ entry, rowState, model }: EntryParams): LiveGroupModel | null => {
  if (entry.kind === 'agent') {
    return agentGroupOf({
      entry,
      rowState,
      turnByAgentId: model.turnByAgentId,
      endedAgentIds: model.endedAgentIds,
    });
  }
  return null;
};

const STATE_RANK: Readonly<Record<LiveGroupState, number>> = {
  failed: 0,
  waiting: 1,
  working: 2,
};

const compareGroups = (first: LiveGroupModel, second: LiveGroupModel): number => {
  const byState = STATE_RANK[first.state] - STATE_RANK[second.state];
  if (byState !== 0) {
    return byState;
  }
  return first.startedAt - second.startedAt;
};

export const liveGroupsOf = ({ model, agents, now }: Params): ReadonlyArray<LiveGroupModel> => {
  const rowStates = rowStateByIdOf({ model });
  const autoRootIds = new Set<string>(model.autoTrees.map((view) => view.tree.rootAgentId));
  const fromEntries = model.entries.flatMap((entry) => {
    const rowState = rowStates.get(entry.id);
    if (rowState === undefined || (entry.kind === 'agent' && autoRootIds.has(entry.agent.id))) {
      return [];
    }
    const group = groupOfEntry({ entry, rowState, model });
    return group === null ? [] : [group];
  });
  const fromAuto = model.autoTrees.flatMap((view) => {
    const group = autoGroupOf({ view, agents, now });
    const live = group === null ? null : autoGroupModelOf({ group, agents });
    return live === null ? [] : [live];
  });
  return [...fromEntries, ...fromAuto].sort(compareGroups);
};
