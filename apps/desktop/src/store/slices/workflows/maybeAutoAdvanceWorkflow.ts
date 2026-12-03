import type { SessionId, WorkflowRunId } from '@goodboy/types';
import { listOpenQuestionsForSession } from '@goodboy/db';
import {
  classifyWorkflowChain,
  findReusableAgent,
  isAgentStatusSettled,
  runsForWorkflowRun,
} from '@goodboy/core/workflows';
import { tauriDatabase } from '../../../shared/lib/db';
import { isWorkflowRunComplete } from '../../../features/workflows/isWorkflowRunComplete';
import { isRunReadOnly } from '../../../features/workflows/isRunReadOnly';
import {
  budgetBlockMessage,
  sessionBudgetBlockAfterLoad,
  loadSpendLimitTelemetry,
  resolveSpendLimitStop,
} from './budgetBlock';
import { persistOrchestrationStop } from './orchestrateNextStep';
import { activateWorkflowAgentOrNotify } from './activateWorkflowAgentOrNotify';
import { resumeClusterChildren, unsettledClusterChildren } from './clusterImplementation';
import { nextRunMove } from './nextRunMove';
import { waitForSessionSummarizer } from './summarizerGate';
import type { GetFn, SetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';
import { admitWorkflowRun, heldAdmissionBlock } from './workflowPlanApproval';
import { ensureFullAgents } from '../agents/ensureFullAgents';

const advanceInFlight = new Set<SessionId>();

type AdvancingParams = {
  readonly sessionId: SessionId;
};

export const isSessionAdvancing = ({ sessionId }: AdvancingParams): boolean =>
  advanceInFlight.has(sessionId);

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

const startChainedRuns = async ({ get, sessionId }: Params): Promise<void> => {
  const state = get();
  const session = sessionById(state.sessions, sessionId);
  if (session == null) {
    return;
  }
  const templates = state.phaseTemplates[session.workspaceId] ?? [];
  const runs = state.sessionPhaseRuns[sessionId] ?? [];
  for (const candidate of session.workflowRuns) {
    if (
      candidate.discardedAt != null ||
      candidate.triggerMode !== 'after_run' ||
      candidate.chainAfterId == null
    ) {
      continue;
    }
    const predecessor = session.workflowRuns.find((r) => r.id === candidate.chainAfterId);
    if (predecessor == null || predecessor.discardedAt != null) {
      continue;
    }
    const predTemplate = templates.find((t) => t.id === predecessor.workflowId);
    if (predTemplate == null) {
      continue;
    }
    if (
      isWorkflowRunComplete({
        run: predecessor,
        workflow: predTemplate,
        agents: runsForWorkflowRun(runs, predecessor.id),
      })
    ) {
      await get().startWorkflowRun(sessionId, candidate.id);
    }
  }
};

const hasStaticAutoRun = ({ get, sessionId }: Pick<Params, 'get' | 'sessionId'>): boolean =>
  sessionById(get().sessions, sessionId)?.workflowRuns.some(
    (run) =>
      run.autoRun &&
      run.discardedAt == null &&
      run.triggerMode === 'immediate' &&
      run.executionMode !== 'dynamic',
  ) ?? false;

const runAdvance = async ({ set, get, sessionId }: Params): Promise<void> => {
  await startChainedRuns({ set, get, sessionId });
  if (hasStaticAutoRun({ get, sessionId })) {
    await waitForSessionSummarizer({ get, sessionId });
  }

  const state = get();
  const session = sessionById(state.sessions, sessionId);
  if (session == null || session.workflowRuns.length === 0) {
    return;
  }
  const activeRuns = session.workflowRuns
    .filter(
      (r) =>
        r.autoRun &&
        r.discardedAt == null &&
        !isRunReadOnly({ run: r }) &&
        r.triggerMode === 'immediate' &&
        heldAdmissionBlock({ run: r }) === null,
    )
    .sort((a, b) => a.ordinal - b.ordinal);
  if (activeRuns.length === 0) {
    return;
  }
  const sessionBlock = await sessionBudgetBlockAfterLoad({ get, sessionId });
  const sessionBlocked = sessionBlock !== null;
  if (!sessionBlocked) {
    await loadSpendLimitTelemetry({ get, sessionId, runs: activeRuns });
  }
  const runnableRuns: typeof activeRuns = [];
  for (const run of activeRuns) {
    const spendStop = sessionBlocked ? null : resolveSpendLimitStop({ get, sessionId, run });
    const blockMessage = sessionBlocked
      ? budgetBlockMessage({ limitUsd: sessionBlock.capUsd })
      : spendStop?.kind === 'pause'
        ? spendStop.message
        : null;
    if (blockMessage == null) {
      runnableRuns.push(run);
      continue;
    }
    if (run.orchestrationStop?.kind === 'budget') {
      continue;
    }
    await persistOrchestrationStop({
      set,
      sessionId,
      workflowRunId: run.id,
      stop: { kind: 'budget', message: blockMessage },
    });
  }
  if (runnableRuns.length === 0) {
    return;
  }
  const templates = state.phaseTemplates[session.workspaceId] ?? [];
  const runs = state.sessionPhaseRuns[sessionId] ?? [];
  const openQuestions = await listOpenQuestionsForSession(tauriDatabase, sessionId, 'open');

  const strandedContainer = (() => {
    for (const run of runnableRuns) {
      const runAgents = [...runsForWorkflowRun(runs, run.id)].sort((a, b) => a.ordinal - b.ordinal);
      for (const agent of runAgents) {
        if (
          agent.stepId == null ||
          agent.parentAgentId != null ||
          !isAgentStatusSettled({ status: agent.status })
        ) {
          continue;
        }
        if (unsettledClusterChildren(runAgents, agent.id).length > 0) {
          return agent;
        }
      }
    }
    return null;
  })();
  if (
    strandedContainer != null &&
    (await resumeClusterChildren({ set, get, sessionId, container: strandedContainer }))
  ) {
    return;
  }

  let dynamicRunId = null as (typeof activeRuns)[number]['id'] | null;
  const nextPendingAgent = (() => {
    for (const run of runnableRuns) {
      const move = nextRunMove({
        run,
        template: templates.find((t) => t.id === run.workflowId),
        agents: runsForWorkflowRun(runs, run.id),
        openQuestions,
      });
      if (move.kind === 'activate') {
        return move.agent;
      }
      if (move.kind === 'decide') {
        dynamicRunId = run.id;
      }
    }
    return null;
  })();
  if (nextPendingAgent == null && dynamicRunId != null) {
    await get().orchestrateNextStep(sessionId, dynamicRunId);
    return;
  }
  if (nextPendingAgent == null) {
    const announced = get().announcedWorkflowBlocks ?? {};
    const fresh: Record<WorkflowRunId, string> = {};
    for (const run of runnableRuns) {
      const template = templates.find((t) => t.id === run.workflowId);
      if (template == null) {
        continue;
      }
      const runAgents = runsForWorkflowRun(runs, run.id);
      const chain = classifyWorkflowChain(template, runAgents);
      if (chain.kind !== 'blocked') {
        continue;
      }
      const failedAgent = findReusableAgent(runAgents, chain.failedStep.id);
      const marker = `${chain.failedStep.id}:${failedAgent?.id ?? ''}`;
      if (announced[run.id] === marker) {
        continue;
      }
      fresh[run.id] = marker;
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: 'Run blocked',
        body: `The run stopped at ${chain.failedStep.name} because the step failed.`,
        sessionId,
      });
    }
    if (Object.keys(fresh).length > 0) {
      set((current) => ({
        announcedWorkflowBlocks: { ...(current.announcedWorkflowBlocks ?? {}), ...fresh },
      }));
    }
    return;
  }
  const nextRun = runnableRuns.find((run) => run.id === nextPendingAgent.workflowRunId);
  if (
    nextRun !== undefined &&
    (await admitWorkflowRun({ set, sessionId, run: nextRun })) !== null
  ) {
    return;
  }
  await activateWorkflowAgentOrNotify({
    get,
    sessionId,
    agentId: nextPendingAgent.id,
    focus: 'announce',
  });
};

export const maybeAutoAdvanceWorkflow = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId) => {
    if (advanceInFlight.has(sessionId)) {
      set((state) => ({
        pendingAdvanceSessions: new Set([...(state.pendingAdvanceSessions ?? []), sessionId]),
      }));
      return;
    }
    advanceInFlight.add(sessionId);
    try {
      await ensureFullAgents({ set, get, sessionId });
      await runAdvance({ set, get, sessionId });
    } catch (error) {
      console.error('workflow auto-advance failed', error);
    } finally {
      advanceInFlight.delete(sessionId);
      const pendingAdvanceSessions = get().pendingAdvanceSessions ?? new Set<SessionId>();
      if (pendingAdvanceSessions.has(sessionId)) {
        const nextPendingAdvanceSessions = new Set(pendingAdvanceSessions);
        nextPendingAdvanceSessions.delete(sessionId);
        set({ pendingAdvanceSessions: nextPendingAdvanceSessions });
        queueMicrotask(() => {
          void get().maybeAutoAdvanceWorkflow(sessionId);
        });
      }
    }
  };
};
