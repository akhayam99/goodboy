import { formatError } from '@goodboy/ui';
import { insertMessage } from '@goodboy/db';
import type { Message, MessageId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { invokeAgentList, invokeAgentUpdateStatus } from '../../../features/workflows/workflows';
import { detectDrift } from '../../../features/session/drift-detection';
import { purgedAgentIds } from '../sessions/sessionMutators';
import { sessionAwaitsPullRequest } from '../github/sessionAwaitsPullRequest';
import {
  captureArtifactsFromTurn,
  captureScoutDomainsFromTurn,
  emitTurnNudges,
  enqueueSummarizer,
} from './turnHelpers';
import type { GetFn, SetFn } from './types';
import {
  expectsArtifact,
  isAgentMissingArtifact,
  MISSING_ARTIFACT_CODE,
  MISSING_ARTIFACT_MESSAGE,
} from '../../../features/artifacts/turnArtifactOutcome';
import { summarizerSourceOf } from './leadNotes/summarizerSourceOf';
import { AUTO_CONFINED_ROLE, confinedRoleOf } from './confinedRoleOf';
import { NOT_BLOCKED } from './notBlocked';
import type { TurnContext } from './turnContext';
import { enqueueLearnings } from './learningQueue';
import { resolveFailureCauseOf } from './ownFailure/resolveFailureCauseOf';
import { activePlanOf } from './activePlanOf';
import { unchangedPlanNote } from './unchangedPlanNote';
import { WORK_KEPT } from '../notifications/errorRecovery';

const STOPPED_REASON = 'The agent was stopped before it finished.';

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  ctx: TurnContext;
}>;

export const settleTurn = async ({ set, get, ctx }: Params) => {
  const { sessionId } = ctx.input;
  const {
    rewriterCopy,
    workingDir,
    now,
    activeAgentId,
    phaseWorkflowRunId,
    provider,
    isScribeTurn,
    runId,
    agentRowEarly,
    earlyAgentKind,
    resolveAttemptId,
    resolvedPrompt,
  } = ctx;
  const {
    assistantText,
    lastError,
    failureReason,
    isCopyMissing,
    providerFailure,
    turnWasCancelled,
    filesTouchedThisTurn,
  } = ctx.progress;
  if (isScribeTurn && !turnWasCancelled) {
    void get()
      .settleScribe({
        sessionId,
        agentId: activeAgentId,
        assistantText,
        hasFailed: lastError !== null,
      })
      .catch(() => undefined);
  }

  if (rewriterCopy !== null && !turnWasCancelled) {
    void get()
      .settleHistoryRewriter({
        sessionId,
        agentId: activeAgentId,
        assistantText,
        hasFailed: lastError !== null,
      })
      .catch(() => undefined);
  }

  void get()
    .settlePushFix({
      sessionId,
      agentId: activeAgentId,
      hasFailed: lastError !== null || turnWasCancelled,
    })
    .catch((error: unknown) =>
      get().reportError({ title: "Couldn't push the fix.", error, sessionId, recovery: WORK_KEPT }),
    );

  void get()
    .settleBranchPushFix({
      sessionId,
      agentId: activeAgentId,
      hasFailed: lastError !== null || turnWasCancelled,
      wasStopped: turnWasCancelled && lastError === null,
      reason: lastError === null ? STOPPED_REASON : formatError(lastError),
    })
    .catch((error: unknown) =>
      get().reportError({ title: "Couldn't push the fix.", error, sessionId, recovery: WORK_KEPT }),
    );

  if (assistantText.length > 0 && !purgedAgentIds.has(activeAgentId)) {
    const assistantMessage: Message = {
      id: crypto.randomUUID() as MessageId,
      sessionId,
      agentId: activeAgentId,
      role: 'assistant',
      content: assistantText,
      createdAt: now(),
    };
    await insertMessage(tauriDatabase, assistantMessage);
  }

  if (!lastError && !turnWasCancelled && assistantText.length > 0) {
    const isLeadTurn =
      confinedRoleOf({ input: ctx.input, agent: agentRowEarly, childTurn: ctx.childTurn }) ===
      AUTO_CONFINED_ROLE;
    const source = summarizerSourceOf({
      isLeadTurn,
      userTurnText: ctx.userTurnText,
      resolvedPrompt,
    });
    enqueueSummarizer({
      set,
      get,
      sessionId,
      turnInput: source.turnInput,
      turnOutput: assistantText,
      workingDir,
      agentId: activeAgentId,
      leadSource: source.leadSource,
    });
    enqueueLearnings({
      set,
      get,
      sessionId,
      agentId: activeAgentId,
      entry: {
        role: ctx.turnRole,
        turnOrdinal: (get().transcripts[activeAgentId] ?? []).filter(
          (event) => event.kind === 'user_text',
        ).length,
        topics: ctx.explainMoreTopics,
        turnInput: ctx.input.content,
        turnOutput: assistantText,
        workingDir,
      },
    });
    const planBefore =
      earlyAgentKind === 'planner'
        ? activePlanOf({ get, sessionId, agentId: activeAgentId })
        : null;
    const captured = await captureArtifactsFromTurn({
      set,
      sessionId,
      agentId: activeAgentId,
      agentName: agentRowEarly?.name ?? null,
      assistantText,
      emittingProvider: provider,
      sourceTurnId: runId,
      workflowRunId: phaseWorkflowRunId ?? undefined,
      captureMode: ctx.input.captureMode,
    });
    const capturedPlan = captured.plan;
    const unchangedNote = unchangedPlanNote({
      before: planBefore,
      after: activePlanOf({ get, sessionId, agentId: activeAgentId }),
      userText: ctx.userTurnText,
      hasCaptureError: captured.error !== null,
    });
    if (unchangedNote !== null) {
      get().appendTurnEvent(activeAgentId, sessionId, {
        kind: 'decision_note',
        runId,
        message: unchangedNote,
        at: now(),
      });
    }
    if (captured.error !== null) {
      get().appendTurnEvent(activeAgentId, sessionId, {
        kind: 'artifact_capture_failed',
        runId,
        code: captured.error.code,
        message: captured.error.message,
        at: now(),
      });
    }
    const settledAgentRow =
      (get().sessionPhaseRuns[sessionId] ?? []).find((row) => row.id === activeAgentId) ?? null;
    if (
      captured.error !== null &&
      settledAgentRow !== null &&
      settledAgentRow.status === 'completed' &&
      earlyAgentKind !== 'planner' &&
      expectsArtifact({ kind: earlyAgentKind })
    ) {
      await invokeAgentUpdateStatus(settledAgentRow.id, {
        status: 'blocked',
        completedAt: now(),
      });
      const blockedRuns = await invokeAgentList(sessionId);
      set((state) => ({
        sessionPhaseRuns: { ...state.sessionPhaseRuns, [sessionId]: blockedRuns },
      }));
    }
    if (
      captured.error === null &&
      captured.plan === null &&
      captured.artifact === null &&
      settledAgentRow !== null &&
      isAgentMissingArtifact({
        agent: settledAgentRow,
        kind: earlyAgentKind,
        artifacts: get().sessionArtifacts?.[sessionId],
      })
    ) {
      get().appendTurnEvent(activeAgentId, sessionId, {
        kind: 'artifact_capture_failed',
        runId,
        code: MISSING_ARTIFACT_CODE,
        message: MISSING_ARTIFACT_MESSAGE,
        at: now(),
      });
    }
    await captureScoutDomainsFromTurn({
      set,
      sessionId,
      agentId: activeAgentId,
      agentKind: earlyAgentKind,
      assistantText,
    });
    void emitTurnNudges(set, get, sessionId, activeAgentId, assistantText, capturedPlan);
    const driftViolations = detectDrift({
      agentKind: earlyAgentKind,
      assistantText,
      filesEdited: Array.from(filesTouchedThisTurn),
    });
    if (driftViolations.length > 0) {
      void get().emitNotification({
        kind: 'boundary-drift',
        severity: 'warning',
        title: `${agentRowEarly?.name ?? 'Agent'} stepped outside its role`,
        body: driftViolations[0]!.detail,
        sessionId,
        ...(activeAgentId != null && {
          action: { kind: 'open-agent' as const, sessionId, agentId: activeAgentId },
        }),
      });
    }
    if (
      sessionAwaitsPullRequest({ state: get(), sessionId }) &&
      /github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+/.test(assistantText)
    ) {
      void get()
        .refreshSessionPr(sessionId, { force: true })
        .then(() => void get().refreshSessionPrDetail(sessionId, { force: true }));
    }
  }

  void get().recheckSessionMounts({ sessionId, reason: 'turn-end' });

  if (resolveAttemptId !== undefined && (lastError !== null || turnWasCancelled)) {
    await get().recordResolvePhase({
      sessionId,
      agentId: activeAgentId,
      attemptId: resolveAttemptId,
      phase: turnWasCancelled ? 'cancelled' : 'failed',
      error: lastError === null ? null : formatError(lastError),
      failureCause: resolveFailureCauseOf({ failureReason, isCopyMissing }),
    });
  }
  ctx.input.onSettled?.({
    runId,
    assistantText,
    hasFailed: lastError !== null,
    ...(lastError !== null && failureReason !== null && { failureReason }),
    ...(lastError !== null && providerFailure !== null && { providerFailure }),
    wasCancelled: turnWasCancelled,
    filesTouched: Array.from(filesTouchedThisTurn),
  });
  if (lastError) {
    throw lastError;
  }
  return NOT_BLOCKED;
};
