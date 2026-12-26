import {
  type AgentId,
  type RunRoute,
  type RunRouteCloseness,
  type RunRouteShape,
  type SessionId,
  type Workflow,
  type WorkflowId,
} from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { leadRouteOf, presetRouteOf } from './routeChoiceOf';
import { runFindingsOf } from './runFindingsOf';
import { RUN_ROUTE_COPY } from './runRouteCopy';
import type { RunRouteResult } from './runRouteOf';
import { parseRunRoutes, runRoutesKey } from './runRoutesSetting';
import { startRoutedRun } from './startRoutedRun';
import { tauriDatabase } from '../../../shared/lib/db';
import { readRunGuidance } from '../../../store/runtime/runGuidance/readRunGuidance';

export type RunRouteTarget = Readonly<{ kind: 'lead'; sessionId: SessionId; agentId: AgentId }>;

export type RunRouteChoice = Readonly<{
  shape: RunRouteShape;
  presetId: WorkflowId | null;
  closeness: RunRouteCloseness;
}>;

export type RunRouteChange = 'unchanged' | 'second-run';

type Params = {
  readonly target: RunRouteTarget;
  readonly choice: RunRouteChoice;
};

type ResultParams = {
  readonly choice: RunRouteChoice;
  readonly ask: string;
  readonly presets: ReadonlyArray<Workflow>;
};

type RouteParams = {
  readonly choice: RunRouteChoice;
  readonly preset: Workflow | null;
};

const chosenRouteOf = ({ choice, preset }: RouteParams): RunRoute => {
  const why = RUN_ROUTE_COPY.why.picked;
  if (preset === null) {
    return leadRouteOf({ row: 1, why });
  }
  return presetRouteOf({ preset, closeness: choice.closeness, row: 1, why });
};

const chosenResultOf = ({ choice, ask, presets }: ResultParams): RunRouteResult => {
  const preset =
    choice.presetId === null
      ? null
      : (presets.find((candidate) => candidate.id === choice.presetId) ?? null);
  const route = chosenRouteOf({ choice, preset });
  return { route: { ...route, ask }, ask, preset };
};

type LeadParams = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly choice: RunRouteChoice;
};

const changeLeadRun = async ({
  sessionId,
  agentId,
  choice,
}: LeadParams): Promise<RunRouteChange> => {
  await useAppStore.getState().loadSetting(runRoutesKey({ sessionId }));
  const state = useAppStore.getState();
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined || session === null) {
    throw new Error('This session is no longer here');
  }
  const route =
    parseRunRoutes({ raw: state.settings[runRoutesKey({ sessionId })] })[agentId] ?? null;
  const presets = (state.phaseTemplates[session.workspaceId] ?? []).filter(
    (candidate) => candidate.isPreset === true,
  );
  const currentPresetId =
    presets.find((candidate) => candidate.name === route?.presetName)?.id ?? null;
  if (choice.shape === 'lead' && choice.presetId === currentPresetId) {
    return 'unchanged';
  }
  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  const root = agents.find((agent) => agent.id === agentId) ?? null;
  const turn = state.agentTurnState[agentId];
  const isGoing =
    root?.status === 'running' ||
    root?.status === 'pending' ||
    turn?.kind === 'running' ||
    turn?.kind === 'starting';
  if (isGoing) {
    throw new Error(RUN_ROUTE_COPY.stillGoing);
  }
  const ask = route?.ask ?? root?.name ?? '';
  const findings = runFindingsOf({
    done: [],
    summaries: [
      ...(root === null ? [] : [root]),
      ...agents.filter((agent) => agent.parentAgentId === agentId),
    ].map((agent) => ({ name: agent.name, summary: agent.outputSummary })),
  });
  const guidance = await readRunGuidance({
    db: tauriDatabase,
    workspaceId: session.workspaceId,
    agentId,
  });
  await startRoutedRun({
    sessionId,
    result: chosenResultOf({ choice, ask, presets }),
    findings,
    ...(guidance !== null && { guidance }),
  });
  return 'second-run';
};

export const changeRunRoute = ({ target, choice }: Params): Promise<RunRouteChange> =>
  changeLeadRun({ sessionId: target.sessionId, agentId: target.agentId, choice });
