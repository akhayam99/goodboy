import { launchGuardRulesOf } from '@goodboy/core/auto';
import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import {
  acpRunOf,
  customRunOf,
  providerFlags,
  resolveStoredModelSelection,
  classifyProviderError,
} from '@goodboy/core/providers';
import { turnReducer } from '@goodboy/core/turn';
import { updateSessionState } from '@goodboy/db';
import type { TurnEvent } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { runTurn } from '../../../features/chat/turn';
import { cursorMaxModeAdvisory } from '../../../shared/lib/cursorMaxModeAdvisory';
import { applyAgentTurnState } from '../sessions/sessionMutators';
import { displayPath } from '../../../shared/utils/display-path';
import { recordRenderLoop } from './ownFailure/recordRenderLoop';
import { selectWritableMounts } from '../project-mounts/selectors';
import { attachmentReadRoots } from './attachments/attachmentReadRoots';
import { buildTurnReadRoots } from './turnWritableRoots';
import { auditToolCall } from './auditToolCall';
import { resolveErrorTurnMessage } from './resolveErrorTurnMessage';
import { learnFromCliRefusal } from './learnFromCliRefusal';
import { isLostSessionError } from './lostSession/isLostSessionError';
import { turnFailureReasonOf } from './turnFailure/turnFailureReasonOf';
import { createTranscriptOwnedTurnError } from '../../../features/chat/turn-errors';
import { classifyToolCallFailure, toolCallFailureMessage } from './classifyToolCallFailure';
import { cursorMaxModeMessage, matchCursorMaxModeFailure } from './matchCursorMaxModeFailure';
import { agentLiveKey } from '../../../features/chat/reveal/agentLiveKey';
import { liveTextRegistry } from '../../../features/chat/reveal/liveTextRegistry';
import { revealPacer } from '../../../features/chat/reveal/revealPacer';
import { feedAuthRefusal } from '../providers/feedAuthRefusal';
import { recordUsageTelemetry } from './recordUsageTelemetry';
import { codexMeasuredUsage } from './codexMeasuredUsage';
import { copilotTurnUsage } from './copilotTurnUsage';
import type { GetFn, SetFn } from './types';
import { AUTO_CONFINED_ROLE, confinedRoleOf, READ_ONLY_ANSWER_ROLE } from './confinedRoleOf';
import { roleToolsOf } from './roleTools/roleToolsOf';
import { isAutoChildTurn } from './isAutoChildTurn';
import { canReachPullRequest } from './reach/canReachPullRequest';
import { readReachSources } from './reach/readReachSources';
import { publishTurnSpawn } from './childTurn/publishTurnSpawn';
import type { TurnContext } from './turnContext';

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  ctx: TurnContext;
  onSpawned: () => void;
}>;

type ApplyEventParams = Readonly<{
  rawEvent: TurnEvent;
}>;

export const readTurnStream = async ({ set, get, ctx, onSpawned }: Params) => {
  const { sessionId } = ctx.input;
  const {
    session,
    rewriterCopy,
    turnMountId,
    copyPath,
    workingDir,
    now,
    activeAgentId,
    provider,
    model,
    spawnModel,
    resolvedModel,
    effortFlag,
    apiKeyBinding,
    isScribeTurn,
    writerLease,
    writeSetLease,
    runId,
    providerInfo,
    claudeFlags,
    effectiveRules,
    progress,
    resolveCandidateWriter,
    resumeSessionId,
    fullSystemPrompt,
    writableRoots,
    isolatedCopyPath,
    turnSpanBase,
    resolvedPrompt,
    agentRowEarly,
  } = ctx;
  const { filesTouchedThisTurn, editedPathsThisTurn } = progress;
  const confinedRole = ctx.isReadOnlyAnswer
    ? READ_ONLY_ANSWER_ROLE
    : confinedRoleOf({ input: ctx.input, agent: agentRowEarly, childTurn: ctx.childTurn });
  if (ctx.hasAdmission) {
    await publishTurnSpawn({ agentId: activeAgentId, runId, nowMs: Date.now() });
  }
  const mountReadRoots =
    isolatedCopyPath === null
      ? buildTurnReadRoots({
          mounts: selectWritableMounts({ state: get(), sessionId }),
          workingDir,
        })
      : [];
  const readRoots = Array.from(
    new Set([
      ...mountReadRoots,
      ...attachmentReadRoots({
        refs: ctx.attachmentRefs,
        workingDir,
        isCopiedIntoWorkingDir: ctx.activeMount !== undefined,
      }),
    ]),
  );
  const customRun = providerFlags({ id: provider }).hasCustomEndpoint
    ? customRunOf({ model: spawnModel })
    : null;
  const acpRun = providerFlags({ id: provider }).hasAcpAgent
    ? acpRunOf({ model: spawnModel })
    : null;
  const reach = await readReachSources({
    sessionId,
    db: tauriDatabase,
    workspaceId: session.workspaceId,
    agentId: activeAgentId,
  });
  const isAutoChild = isAutoChildTurn({ input: ctx.input, confinedRole, childTurn: ctx.childTurn });
  const roleTools = roleToolsOf({
    confinedRole,
    isAutoChild,
    mountRoots: (get().sessionMounts[sessionId] ?? []).flatMap((view) =>
      view.worktreePath === null ? [] : [view.worktreePath],
    ),
    isReadOnly: claudeFlags.permissionMode === 'plan',
  });
  const childGuard = ctx.childTurn?.guard ?? null;
  const launchGuard = childGuard === null ? null : launchGuardRulesOf({ guard: childGuard });
  const rememberEvent = ({ rawEvent }: ApplyEventParams): void => {
    if (rawEvent.kind === 'provider_session_init') {
      progress.providerThreadId = rawEvent.providerSessionId;
      return;
    }
    if (rawEvent.kind === 'error') {
      progress.receivedProviderError = true;
      progress.receivedStreamError = true;
      return;
    }
    if (rawEvent.kind === 'assistant_text') {
      progress.assistantText += rawEvent.delta;
      resolveCandidateWriter.append({ delta: rawEvent.delta });
      return;
    }
    if (rawEvent.kind === 'tool_call_start') {
      progress.hasCalledTool = true;
      return;
    }
    if (rawEvent.kind === 'file_edit') {
      filesTouchedThisTurn.add(displayPath(rawEvent.path, workingDir));
      editedPathsThisTurn.add(rawEvent.path);
    }
  };
  const applyEvent = async ({ rawEvent }: ApplyEventParams): Promise<void> => {
    const isTerminalStreamFailure =
      rawEvent.kind === 'error' &&
      progress.streamFailure === null &&
      (turnFailureReasonOf({ message: rawEvent.message }) !== null ||
        classifyProviderError({ message: rawEvent.message }).kind === 'read_only_unheld' ||
        (resumeSessionId !== undefined &&
          (isLostSessionError({ message: rawEvent.message }) ||
            classifyProviderError({ message: rawEvent.message }).kind === 'context_full')));
    if (isTerminalStreamFailure) {
      progress.streamFailure = rawEvent.message;
    }
    rememberEvent({ rawEvent });
    const maxModeFailure =
      provider === 'cursor' && rawEvent.kind === 'error'
        ? matchCursorMaxModeFailure({ message: rawEvent.message })
        : null;
    if (maxModeFailure != null) {
      const advisorySelection = resolveStoredModelSelection({
        provider: 'cursor',
        id: maxModeFailure.model,
      });
      cursorMaxModeAdvisory.mark({
        accountId: get().authResults?.cursor?.identity ?? 'unknown',
        model:
          advisorySelection.report?.kind === 'unknown'
            ? maxModeFailure.model
            : advisorySelection.selection.key,
      });
    }
    const resolvedEvent: TurnEvent =
      rawEvent.kind === 'error'
        ? {
            ...rawEvent,
            message:
              maxModeFailure != null
                ? cursorMaxModeMessage(maxModeFailure)
                : resolveErrorTurnMessage({
                    message: rawEvent.message,
                    providerId: provider,
                    identity: get().authResults?.[provider]?.identity ?? null,
                    model: spawnModel,
                  }),
          }
        : rawEvent;
    if (rawEvent.kind === 'error') {
      learnFromCliRefusal({
        get,
        providerId: provider,
        accountId: progress.accountId,
        plan: progress.plan,
        model: spawnModel,
        message: rawEvent.message,
      });
      feedAuthRefusal({
        set,
        get,
        providerId: provider,
        runId,
        message: rawEvent.message,
      });
    }
    const event: TurnEvent =
      resolvedEvent.kind === 'provider_session_init'
        ? { ...resolvedEvent, provider }
        : resolvedEvent.kind === 'usage'
          ? copilotTurnUsage({
              event: resolvedEvent,
              events: get().transcripts[activeAgentId] ?? [],
            })
          : resolvedEvent;
    if (event.kind === 'error') {
      revealPacer.flushRun({ runId, agentId: activeAgentId });
    }
    if (event.kind === 'assistant_text') {
      liveTextRegistry.mark({ runId });
      liveTextRegistry.mark({ runId: agentLiveKey({ agentId: activeAgentId }) });
    }
    if (!isTerminalStreamFailure) {
      get().appendTurnEvent(activeAgentId, sessionId, event);
    }
    if (event.kind === 'tool_call_end' && event.isError === true) {
      const toolCallFailure = classifyToolCallFailure({ output: event.output });
      const toolCallFailureText = toolCallFailureMessage(toolCallFailure);
      if (toolCallFailureText !== null) {
        progress.receivedProviderError = true;
        get().appendTurnEvent(activeAgentId, sessionId, {
          kind: 'error',
          runId,
          message: toolCallFailureText,
          retryable: true,
          at: now(),
        });
      }
    }
    if (provider === 'anthropic' && event.kind === 'tool_call_start') {
      await auditToolCall({
        event,
        runId,
        sessionId,
        workspaceId: session.workspaceId,
        effectiveRules,
      });
    }

    if (event.kind === 'usage') {
      await recordUsageTelemetry(set, get, {
        event: await codexMeasuredUsage({ event, provider, threadId: progress.providerThreadId }),
        provider,
        model,
        runId,
        sessionId,
        now,
      });
      if (provider === 'codex') {
        void get().refreshCodexLimits();
      }
    }

    const currentAgentState = get().agentTurnState[activeAgentId];
    if (currentAgentState?.kind === 'running') {
      const reduced = turnReducer(currentAgentState, { kind: 'receive_event', event });
      if (reduced !== currentAgentState) {
        const derived = applyAgentTurnState(set, sessionId, activeAgentId, reduced, now());
        await updateSessionState(tauriDatabase, sessionId, derived, now());
      }
    }
  };
  for await (const rawEvent of runTurn(
    {
      runId,
      provider,
      model: spawnModel,
      workingDir,
      writableRoots,
      ...(readRoots.length > 0 && { readRoots }),
      prompt: resolvedPrompt,
      binary: providerInfo?.binary,
      workspaceId: session.workspaceId,
      sessionId,
      ...(turnMountId !== null && copyPath === null && { mountId: turnMountId }),
      agentId: turnSpanBase.agentId,
      ...(turnSpanBase.workflowRunId !== null && { workflowRunId: turnSpanBase.workflowRunId }),
      ...(resumeSessionId !== undefined && { resumeSessionId }),
      systemPrompt: fullSystemPrompt,
      ...(effortFlag !== undefined && { effort: effortFlag }),
      ...(resolvedModel.maxMode === true && { cursorMaxMode: true }),
      ...(writerLease !== undefined && { writerLease }),
      ...(writeSetLease !== undefined && { writeSetLease }),
      ...(confinedRole !== undefined && { confinedRole }),
      ...(ctx.input.deliveryId !== undefined && { deliveryId: ctx.input.deliveryId }),
      ...(ctx.hasAdmission && { hasAdmission: true }),
      ...(ctx.isFolderWriter && { isFolderWriter: true }),
      ...((isolatedCopyPath !== null || isScribeTurn) && { blocksPush: true }),
      ...(isAutoChild && { isAutoChild: true }),
      ...(roleTools !== null && { roleTools }),
      ...(canReachPullRequest({
        goal: reach.goal,
        content: ctx.input.ownText ?? ownWordsOf({ text: ctx.input.content }),
        guidance: reach.guidance,
        merging: reach.merging,
      }) && {
        canReachPullRequest: true,
      }),
      ...(rewriterCopy !== null && { excludesTmp: true }),
      ...(confinedRole === AUTO_CONFINED_ROLE &&
        ctx.attachmentRefs.length > 0 && { isAttachmentReadNeeded: true }),
      ...(launchGuard !== null && { launchGuard }),
      ...(apiKeyBinding ?? {}),
      ...(customRun !== null && { customRun }),
      ...(acpRun !== null && { acpRun }),
      ...claudeFlags,
    },
    now,
    {
      onProviderLimits: (limits) => void get().recordProviderLimits({ limits }),
      onSpawned,
      owner: {
        agentId: turnSpanBase.agentId,
        sessionId: turnSpanBase.sessionId,
        workspaceId: turnSpanBase.workspaceId,
        workflowRunId: turnSpanBase.workflowRunId,
        stepRole: turnSpanBase.stepRole,
        provider,
        model: turnSpanBase.model,
        effort: turnSpanBase.effort,
        route: turnSpanBase.route,
        startedAt: turnSpanBase.startedAt,
        workingDir,
        mountId: turnMountId,
      },
    },
  )) {
    try {
      await applyEvent({ rawEvent });
    } catch (error) {
      console.warn('applying a stream event failed, the run keeps reading', error);
      recordRenderLoop({ error, where: 'applying a stream event' });
    }
  }
  if (progress.streamFailure !== null) {
    throw createTranscriptOwnedTurnError({ message: progress.streamFailure, cause: null });
  }
};
