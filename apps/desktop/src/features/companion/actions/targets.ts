import { isAgentStatusSettled } from '@goodboy/core/workflows';
import type { RunState as RunStateOf } from '@goodboy/core/run-state';
import type {
  Agent,
  OpenQuestion,
  Session,
  SessionId,
  TurnState,
  WorkflowRun,
} from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AgentState, RunState } from '../contract/projections';
import { cachedEndedRunIdsOf } from '../../../store/slices/session-view/settle/cachedEndedRunIdsOf';
import { agentIdOf, sessionIdOf } from './ids';
import { isRunReadOnly } from '../../workflows/isRunReadOnly';
import { isRunAskingOf } from '../../auto/isRunAskingOf';
import { autoTreeWordOf } from '../../auto/autoTreeWordOf';
import { agentStateOf as workAgentStateOf } from '../../workTreeModel/agentStateOf';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type SessionParams = {
  readonly store: AppStore;
  readonly workspaceId: string;
  readonly sessionId: string;
};

export const sessionOfAction = ({
  store,
  workspaceId,
  sessionId,
}: SessionParams): Session | null => {
  const session = sessionById(store.sessions, sessionId);
  if (session === undefined || session.workspaceId !== workspaceId) {
    return null;
  }
  return session;
};

type RunParams = {
  readonly session: Session;
  readonly runId: string;
};

type RunStateFromParams = {
  readonly run: WorkflowRun;
  readonly agents: ReadonlyArray<Agent>;
  readonly stepCount?: number | undefined;
};

const isRunWaitingForGo = ({ run, agents, stepCount }: RunStateFromParams): boolean => {
  if (run.executionMode !== 'dynamic' && stepCount === undefined) {
    return false;
  }
  const steps = agents.filter((agent) => agent.parentAgentId == null);
  return (
    steps.some((agent) => agent.status !== 'pending') &&
    steps.every((agent) => agent.status !== 'running')
  );
};

const isStaticRunDone = ({ run, agents, stepCount }: RunStateFromParams): boolean => {
  if (run.executionMode === 'dynamic' || stepCount === undefined || stepCount === 0) {
    return false;
  }
  const settled = agents.filter(
    (agent) => agent.parentAgentId == null && isAgentStatusSettled({ status: agent.status }),
  );
  return settled.length >= stepCount;
};

export const runStateFrom = ({ run, agents, stepCount }: RunStateFromParams): RunState => {
  const params = { run, agents, stepCount };
  if (isRunReadOnly({ run })) {
    return 'stopped';
  }
  if (run.orchestrationOutcome === 'done' || isStaticRunDone(params)) {
    return 'done';
  }
  if (run.orchestrationStop?.kind === 'failure') {
    return 'failed';
  }
  if (
    run.orchestrationStop?.kind === 'operator' ||
    run.orchestrationStop?.kind === 'paused' ||
    run.orchestrationStop?.kind === 'budget'
  ) {
    return 'paused';
  }
  if (agents.some((agent) => agent.status === 'running')) {
    return 'running';
  }
  if (
    run.orchestrationOutcome === 'blocked' ||
    agents.some((agent) => agent.status === 'blocked')
  ) {
    return 'waiting';
  }
  return isRunWaitingForGo(params) ? 'waiting' : 'running';
};

type RunStateParams = {
  readonly store: AppStore;
  readonly sessionId: SessionId;
  readonly run: WorkflowRun;
};

type StepCountParams = {
  readonly store: AppStore;
  readonly sessionId: SessionId;
  readonly run: WorkflowRun;
};

const stepCountOf = ({ store, sessionId, run }: StepCountParams): number | undefined => {
  const session = sessionById(store.sessions, sessionId);
  const workflows = [
    ...(store.sessionWorkflows?.[sessionId] ?? []),
    ...(session === undefined ? [] : (store.phaseTemplates?.[session.workspaceId] ?? [])),
  ];
  return workflows.find((workflow) => workflow.id === run.workflowId)?.steps.length;
};

type AgentParams = {
  readonly store: AppStore;
  readonly sessionId: SessionId;
  readonly agentId: string;
};

export const isAgentOfSession = ({ store, sessionId, agentId }: AgentParams): boolean => {
  if ((store.sessionPhaseRuns[sessionId] ?? []).some((agent) => agent.id === agentId)) {
    return true;
  }
  return (store.autoTreeViews?.[sessionId] ?? []).some(
    (view) =>
      view.tree.rootAgentId === agentId ||
      view.delegations.some((delegation) => delegation.childAgentId === agentId),
  );
};

type AgentStateFromParams = {
  readonly turn: TurnState | undefined;
  readonly agent: Agent | undefined;
  readonly view?: AutoTreeView | undefined;
  readonly isEnded: boolean;
  readonly isRunAsking: boolean;
};

const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

type FaceParams = {
  readonly turn: TurnState | undefined;
  readonly agent: Agent;
  readonly view: AutoTreeView | undefined;
  readonly isEnded: boolean;
  readonly isRunAsking: boolean;
};

type Face = Readonly<{
  run: RunStateOf;
  isFailed: boolean;
}>;

const faceOf = ({ turn, agent, view, isEnded, isRunAsking }: FaceParams): Face => {
  if (view !== undefined) {
    const tree = autoTreeWordOf({ view, rootTurn: turn ?? null, isEnded, isRunAsking });
    return { run: tree.run, isFailed: tree.state === 'failed' };
  }
  const state = workAgentStateOf({ agent, turn, openQuestions: NO_QUESTIONS, isEnded });
  return { run: state.run, isFailed: state.status === 'failed' };
};

export const agentStateFrom = ({
  turn,
  agent,
  view,
  isEnded,
  isRunAsking,
}: AgentStateFromParams): AgentState => {
  if (agent === undefined) {
    if (turn?.kind === 'running') {
      return 'running';
    }
    if (turn?.kind === 'blocked') {
      return 'waiting';
    }
    return turn?.kind === 'error' ? 'failed' : 'done';
  }
  const { run, isFailed } = faceOf({ turn, agent, view, isEnded, isRunAsking });
  switch (run) {
    case 'running':
      return 'running';
    case 'needsYou':
      return isFailed ? 'failed' : 'waiting';
    case 'stopped':
      return 'stopped';
    case 'queued':
    case 'over':
      return turn?.kind === 'error' ? 'failed' : 'done';
    default: {
      const exhaustive: never = run;
      return exhaustive;
    }
  }
};

export const agentStateOf = ({ store, sessionId, agentId }: AgentParams): AgentState => {
  const view = (store.autoTreeViews?.[sessionId] ?? []).find(
    (tree) => tree.tree.rootAgentId === agentId,
  );
  return agentStateFrom({
    turn: store.agentTurnState[agentIdOf({ value: agentId })],
    agent: (store.sessionPhaseRuns[sessionId] ?? []).find((candidate) => candidate.id === agentId),
    view,
    isEnded: cachedEndedRunIdsOf({
      state: store,
      sessionId: sessionIdOf({ value: sessionId }),
    }).includes(agentIdOf({ value: agentId })),
    isRunAsking:
      view !== undefined &&
      isRunAskingOf({
        view,
        turnOf: ({ agentId: id }) => store.agentTurnState[id],
        questions: store.sessionOpenQuestions?.[sessionId] ?? [],
      }),
  });
};
