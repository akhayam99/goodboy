import type { RunState } from '@goodboy/core/run-state';
import type {
  Agent,
  AgentId,
  OpenQuestion,
  RunRoute,
  SessionMountView,
  TurnEvent,
  TurnState,
} from '@goodboy/types';
import { agentStateOf } from '../workTreeModel/agentStateOf';
import { NAMES } from '../../shared/utils/names';
import { agentHasUnread } from '../../store/slices/agents/agentHasUnread';
import { runKindLineOf } from './startKind/runKindLineOf';
import type { DotState } from '@goodboy/ui';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { autoDotOf } from '../auto/autoDotOf';
import { isRunAskingOf } from '../auto/isRunAskingOf';
import { autoTreeWordOf } from '../auto/autoTreeWordOf';
import {
  agentKindPalette,
  classifyAgent,
  isAgentsPageKind,
  isStandaloneAgent,
  type AgentKind,
} from './agent-kind';
import { autoRootTitleOf } from './autoRootTitleOf';
import { agentCountLabelOf } from './agentCountLabelOf';
import { agentThreadIds } from './agentThreadIds';
import { commentRunOriginOf } from './commentRunOriginOf';
import { descendantAgentsOf } from './descendantAgentsOf';
import { runAgentCountOf } from './runAgentCountOf';
import { placedAgentsOf } from './placedAgentsOf';
import { NO_TOUCHED_MOUNT_IDS, type TouchedMountIds } from './touchedMountIdsOf';
import { workedMountIdsOf } from './workedMountIdsOf';
import { workBranchesOf, type WorkBranch, type WorkBranchProject } from './workBranchesOf';

type SessionRunKind = 'auto' | 'agent';

type SessionRunShape = 'lead';

type SessionRunOpen = Readonly<
  { kind: 'auto'; agentId: AgentId } | { kind: 'agent'; agentId: AgentId }
>;

export type SessionRunVerb = Readonly<{ kind: 'continue'; agentId: AgentId }>;

export type SessionRun = Readonly<{
  id: string;
  kind: SessionRunKind;
  shape: SessionRunShape;
  title: string;
  origin: string;
  dot: DotState;
  run: RunState;
  stateWord: string;
  isInProgress: boolean;
  isWaiting: boolean;
  isArchived: boolean;
  isFinished: boolean;
  isUnread: boolean;
  isRestartStopped: boolean;
  progress: string;
  startedAt: number;
  agentIds: ReadonlyArray<AgentId>;
  open: SessionRunOpen;
  verb: SessionRunVerb | null;
  branches: ReadonlyArray<WorkBranch>;
  goneBranches: ReadonlyArray<WorkBranch>;
}>;

type SessionRunRow = Omit<SessionRun, 'branches' | 'goneBranches'>;

type Params = {
  readonly agents: ReadonlyArray<Agent>;
  readonly kindOverride: Readonly<Record<string, AgentKind>>;
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly rootTurns: Readonly<Record<string, TurnState | undefined>>;
  readonly turnByAgentId: ReadonlyMap<string, TurnState>;
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly projects: ReadonlyArray<WorkBranchProject>;
  readonly routes?: Readonly<Record<string, RunRoute>>;
  readonly commentPlaces?: Readonly<Record<string, string>>;
  readonly touchedMountIds?: TouchedMountIds;
  readonly endedAgentIds?: ReadonlySet<AgentId>;
};

const NO_ENDED: ReadonlySet<AgentId> = new Set();

const NO_ROUTES: Readonly<Record<string, RunRoute>> = {};

const NO_PLACES: Readonly<Record<string, string>> = {};

type OriginParams = {
  readonly agent: Agent;
  readonly places: Readonly<Record<string, string>>;
  readonly fallback: () => string;
};

const originOf = ({ agent, places, fallback }: OriginParams): string =>
  agent.sourceKind === 'comment_run'
    ? commentRunOriginOf({ threadIds: agentThreadIds(agent), places })
    : fallback();

const NO_EVENTS: ReadonlyArray<TurnEvent> = [];

type TimeParams = {
  readonly value: string | number | null | undefined;
};

const timeOf = ({ value }: TimeParams): number => {
  if (value === null || value === undefined) {
    return 0;
  }
  if (typeof value === 'number') {
    return value;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

type StateParams = {
  readonly run: RunState;
};

const progressStateOf = ({ run }: StateParams) => ({
  isInProgress: run === 'running' || run === 'needsYou',
  isWaiting: run === 'needsYou',
});

type UnreadParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly agentIds: ReadonlyArray<AgentId>;
};

const isUnreadOf = ({ agents, agentIds }: UnreadParams): boolean =>
  agents.some((agent) => agentIds.includes(agent.id) && agentHasUnread(agent, false));

type ContinueAgentParams = {
  readonly agent: Agent;
};

const continueAgentVerbOf = ({ agent }: ContinueAgentParams): SessionRunVerb | null =>
  agent.status === 'stopped' && agent.doneAt == null
    ? { kind: 'continue', agentId: agent.id }
    : null;

type AutoRowParams = {
  readonly root: Agent;
  readonly agents: ReadonlyArray<Agent>;
  readonly autoViews: ReadonlyArray<AutoTreeView>;
  readonly rootTurns: Params['rootTurns'];
  readonly turnByAgentId: Params['turnByAgentId'];
  readonly questions: Params['questions'];
  readonly route: RunRoute | null;
  readonly places: Readonly<Record<string, string>>;
  readonly endedAgentIds: ReadonlySet<AgentId>;
};

type FaceParams = {
  readonly dot: DotState;
  readonly run: RunState;
  readonly word: string;
};

type RootFaceParams = {
  readonly agent: Agent;
  readonly turn: TurnState | undefined;
  readonly isEnded: boolean;
};

const agentFaceOf = ({ agent, turn, isEnded }: RootFaceParams): FaceParams => {
  const { dot, run, word } = agentStateOf({ agent, turn, openQuestions: NO_QUESTIONS, isEnded });
  return { dot, run, word };
};

type TreeFaceParams = {
  readonly view: AutoTreeView;
  readonly turn: TurnState | null;
  readonly isEnded: boolean;
  readonly turnByAgentId: Params['turnByAgentId'];
  readonly questions: Params['questions'];
};

const treeFaceOf = ({
  view,
  turn,
  isEnded,
  turnByAgentId,
  questions,
}: TreeFaceParams): FaceParams => {
  const { state, run, word } = autoTreeWordOf({
    view,
    rootTurn: turn,
    isEnded,
    isRunAsking: isRunAskingOf({
      view,
      turnOf: ({ agentId }) => turnByAgentId.get(agentId),
      questions,
    }),
  });
  return { dot: autoDotOf({ state }), run, word };
};

const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

const autoRowOf = ({
  root,
  agents,
  autoViews,
  rootTurns,
  turnByAgentId,
  questions,
  route,
  places,
  endedAgentIds,
}: AutoRowParams): SessionRunRow => {
  const view = autoViews.find((candidate) => candidate.tree.rootAgentId === root.id);
  const isEnded = endedAgentIds.has(root.id);
  const face =
    view === undefined
      ? agentFaceOf({ agent: root, turn: rootTurns[root.id], isEnded })
      : treeFaceOf({ view, turn: rootTurns[root.id] ?? null, isEnded, turnByAgentId, questions });
  const children = descendantAgentsOf({ agents, rootId: root.id });
  const agentIds = [root.id, ...children.map((child) => child.id)];
  return {
    id: root.id,
    kind: 'auto',
    shape: 'lead',
    title: autoRootTitleOf({ name: root.name, ask: view?.rootAsk ?? null, events: NO_EVENTS }),
    origin: originOf({
      agent: root,
      places,
      fallback: () =>
        runKindLineOf({ line: { kind: 'lead', planName: route?.presetName ?? null } }),
    }),
    dot: face.dot,
    run: face.run,
    stateWord: face.word,
    ...progressStateOf({ run: face.run }),
    isArchived: false,
    isFinished: face.run === 'over',
    isUnread: isUnreadOf({ agents, agentIds }),
    isRestartStopped: false,
    progress: agentCountLabelOf({
      count: runAgentCountOf({ agentIds: children.map((child) => child.id) }),
    }),
    startedAt: view === undefined ? timeOf({ value: root.startedAt }) : view.tree.createdAt,
    agentIds,
    open: { kind: 'auto', agentId: root.id },
    verb: face.run === 'stopped' || isEnded ? continueAgentVerbOf({ agent: root }) : null,
  };
};

type AgentRowParams = {
  readonly agent: Agent;
  readonly kind: AgentKind;
  readonly agents: ReadonlyArray<Agent>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly turn: TurnState | undefined;
  readonly places: Readonly<Record<string, string>>;
  readonly endedAgentIds: ReadonlySet<AgentId>;
};

const agentRowOf = ({
  agent,
  kind,
  agents,
  questions,
  turn,
  places,
  endedAgentIds,
}: AgentRowParams): SessionRunRow => {
  const state = agentStateOf({
    agent,
    turn,
    openQuestions: questions.filter(
      (question) => question.status === 'open' && question.createdByAgentId === agent.id,
    ),
    isEnded: endedAgentIds.has(agent.id),
  });
  const children = descendantAgentsOf({ agents, rootId: agent.id });
  const agentIds = [agent.id, ...children.map((child) => child.id)];
  return {
    id: agent.id,
    kind: 'agent',
    shape: 'lead',
    title: agent.name,
    origin: originOf({
      agent,
      places,
      fallback: () =>
        runKindLineOf({ line: { kind: 'agent', role: agentKindPalette({ kind }).label } }),
    }),
    dot: state.dot,
    run: state.run,
    stateWord: state.word,
    ...progressStateOf({ run: state.run }),
    isArchived: false,
    isFinished: state.isFinished,
    isUnread: isUnreadOf({ agents, agentIds }),
    isRestartStopped: state.run === 'stopped' && agent.stoppedBy === 'app',
    progress: agentCountLabelOf({ count: runAgentCountOf({ agentIds }) }),
    startedAt: timeOf({ value: agent.startedAt }),
    agentIds,
    open: { kind: 'agent', agentId: agent.id },
    verb:
      (state.run === 'stopped' && state.word === NAMES.stopped) || endedAgentIds.has(agent.id)
        ? continueAgentVerbOf({ agent })
        : null,
  };
};

type RankParams = {
  readonly run: SessionRun;
};

const rankOf = ({ run }: RankParams): number => {
  if (run.run === 'over') {
    return run.isUnread ? 3 : 4;
  }
  if (run.run === 'needsYou') {
    return 0;
  }
  return run.run === 'running' ? 1 : 2;
};

const compareRuns = (first: SessionRun, second: SessionRun): number => {
  const rankGap = rankOf({ run: first }) - rankOf({ run: second });
  return rankGap === 0 ? second.startedAt - first.startedAt : rankGap;
};

export const sessionRunsOf = ({
  agents,
  kindOverride,
  autoViews,
  questions,
  rootTurns,
  turnByAgentId,
  mounts,
  projects,
  routes = NO_ROUTES,
  commentPlaces = NO_PLACES,
  touchedMountIds = NO_TOUCHED_MOUNT_IDS,
  endedAgentIds = NO_ENDED,
}: Params): ReadonlyArray<SessionRun> => {
  const standalone = agents.filter((agent) => isStandaloneAgent({ agent }));
  const kinds = standalone.map((agent) => ({
    agent,
    kind: classifyAgent({ agent, override: kindOverride[agent.id] ?? null }),
  }));
  const autoRows = kinds
    .filter(({ kind }) => kind === 'auto')
    .map(({ agent }) =>
      autoRowOf({
        root: agent,
        agents,
        autoViews,
        rootTurns,
        turnByAgentId,
        questions,
        route: routes[agent.id] ?? null,
        places: commentPlaces,
        endedAgentIds,
      }),
    );
  const agentRows = kinds
    .filter(({ kind }) => isAgentsPageKind({ kind }))
    .map(({ agent, kind }) =>
      agentRowOf({
        agent,
        kind,
        agents,
        questions,
        turn: turnByAgentId.get(agent.id),
        places: commentPlaces,
        endedAgentIds,
      }),
    );
  const workedMountIds = workedMountIdsOf({ agents, autoViews, mounts, touchedMountIds });
  const placedAgents = placedAgentsOf({
    agents,
    autoViews,
    mounts,
    touchedMountIds: workedMountIds,
  });
  return [...autoRows, ...agentRows]
    .map((row) => {
      const branches = workBranchesOf({
        agentIds: row.agentIds,
        agents: placedAgents,
        mounts,
        projects,
        touchedMountIds: workedMountIds,
      });
      const touched = workBranchesOf({
        agentIds: row.agentIds,
        agents: placedAgents,
        mounts,
        projects,
        touchedMountIds: workedMountIds,
        isDetachedIncluded: true,
      });
      return {
        ...row,
        branches,
        goneBranches: touched.filter(
          (branch) => !branches.some((attached) => attached.mountId === branch.mountId),
        ),
      };
    })
    .sort(compareRuns);
};
