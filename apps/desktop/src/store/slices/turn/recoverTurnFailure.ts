import {
  classifyProviderError,
  fallbackWantsThinker,
  nextRoleModelChoice,
  planTurnFallback,
  resolveStoredModelSelection,
} from '@goodboy/core/providers';
import { formatError } from '@goodboy/ui';
import { updateProviderRunStatus } from '@goodboy/db';
import type { ProviderId, TurnState } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { CommandError } from '../../../shared/lib/invokeCommand';
import { answersLeftOf } from '../permissions/answersLeftOf';
import { ALREADY_SENT_MESSAGE } from './handDelivery';
import { appTurnError } from './ownFailure/appTurnError';
import { recordRenderLoop } from './ownFailure/recordRenderLoop';
import { settleMissingFolder, type MissingFolder } from './ownFailure/settleMissingFolder';
import { cancelTurn } from '../../../features/chat/turn';
import { invokeAgentList } from '../../../features/workflows/workflows';
import { settleLostAdmission } from './unstartedTurn/settleLostAdmission';
import { settleStoppedStart } from './unstartedTurn/settleStoppedStart';
import { failOwnedRun } from './runOwnership/failOwnedRun';
import { writeOwnedSessionState } from './runOwnership/writeOwnedSessionState';
import {
  providersCoolingDown,
  withProviderCooldown,
} from '../../../features/providers/taskModelRouting';
import { limitResetAtOf } from '../../../features/chat/limitResetAtOf';
import {
  createTranscriptOwnedTurnError,
  isTranscriptOwnedTurnError,
} from '../../../features/chat/turn-errors';
import { newSessionNoteOf } from './lostSession/newSessionNoteOf';
import { KIND_TO_ROLE } from '../../../features/session/agent-kind';
import { cursorMaxModeAdvisory } from '../../../shared/lib/cursorMaxModeAdvisory';
import { applyAgentTurnState, cancelledRunIds } from '../sessions/sessionMutators';
import { captureMaterializeRequestsFromTurn } from './turnHelpers';
import { resolveErrorTurnMessage } from './resolveErrorTurnMessage';
import { feedAuthRefusal } from '../providers/feedAuthRefusal';
import { providerFailureOf } from '../../../features/providers/providerFailureOf';
import { learnFromCliRefusal } from './learnFromCliRefusal';
import { isLostSessionError } from './lostSession/isLostSessionError';
import { turnFailureReasonOf } from './turnFailure/turnFailureReasonOf';
import { fallbackNoticeMessage } from './fallbackNoticeMessage';
import { usageLimitNoticeOf } from '../limitStops/usageLimitNoticeOf';
import { cursorMaxModeMessage, matchCursorMaxModeFailure } from './matchCursorMaxModeFailure';
import { recordTurnSpan } from './recordTurnSpan';
import { selectResolvedSettings } from '../overrides/selectResolvedSettings';
import { selectBlockedModels } from '../providers/selectBlockedModels';
import { selectNoAccessModels } from '../providers/selectNoAccessModels';
import type { GetFn, SendTurnResult, SetFn, SendTurnInput, TurnLease } from './types';
import { limitResetWordsOf } from '../../../features/chat/limitResetWordsOf';
import type { TurnContext } from './turnContext';
import { leaseLostMessage } from './folderLease/leaseLostMessage';
import { liveEnabledProviders } from '../../runtime/models/liveEnabledProviders';
import { withProviderStrike } from '../providerLimits/providerStrikes';

type RetryTarget = Readonly<{ provider: ProviderId; model: string; isSessionLost?: boolean }>;

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  lease: TurnLease;
  ctx: TurnContext;
  err: unknown;
  runOnce: (params: {
    readonly input: SendTurnInput;
    readonly lease: TurnLease;
  }) => Promise<SendTurnResult>;
}>;

export const recoverTurnFailure = async ({ set, get, lease, ctx, err, runOnce }: Params) => {
  const {
    sessionId,
    content,
    leadMovedContent,
    attachments,
    override,
    force: isForced,
    origin,
    ownText,
    retry,
    onStarted,
    onWritingUserText,
    onSettled,
    permissionOnceAllows,
    folderTarget,
  } = ctx.input;
  const {
    session,
    turnTarget,
    turnMountId,
    copyPath,
    now,
    activeAgentId,
    attachmentRefs,
    phaseDefinition,
    provider,
    spawnModel,
    connectedProviders,
    runId,
    resolvedAgentId,
    earlyAgentKind,
    progress,
    turnSpanBase,
    touchedMountsForTurn,
    recordTurnFiles,
    resolvedAsks,
    childTurn,
  } = ctx;
  const confinedRole = childTurn?.role ?? ctx.input.confinedRole;
  const confinement = confinedRole === undefined ? {} : { confinedRole };
  const { hasCalledTool } = progress;
  const answersOfAsks = {
    resolvedAsks: {
      ...resolvedAsks,
      held: answersLeftOf({ held: resolvedAsks.held, hasCalledTool }),
    },
    ...(permissionOnceAllows !== undefined && !hasCalledTool && { permissionOnceAllows }),
  };
  const { assistantText } = progress;
  if (err instanceof CommandError && err.kind === 'admission_lost') {
    await settleLostAdmission({ set, get, ctx, err });
    return null;
  }
  if (err instanceof CommandError && err.kind === 'stopped') {
    await settleStoppedStart({ set, get, ctx, err });
    return null;
  }
  const isAppError = appTurnError.is({ error: err });
  if (isAppError) {
    console.warn('An internal error stopped a turn', err);
    recordRenderLoop({ error: err instanceof Error ? err.cause : err, where: 'settling a turn' });
    await cancelTurn(runId).catch((cancelError: unknown) =>
      console.warn('stopping the run after an internal error failed', cancelError),
    );
  }
  const missingFolder: MissingFolder | null =
    err instanceof CommandError && err.kind === 'working_dir_missing'
      ? await settleMissingFolder({ get, ctx })
      : null;
  const isLeaseLost = err instanceof CommandError && err.kind === 'writer_lease_not_owned';
  const isOwnFailure = isAppError || isLeaseLost || missingFolder !== null;
  const isAlreadySent = err instanceof CommandError && err.kind === 'delivery_duplicate';
  if (isAlreadySent) {
    onStarted?.();
  }
  const rawMessage = isAlreadySent ? ALREADY_SENT_MESSAGE : formatError(err);
  const maxModeFailure =
    provider === 'cursor' ? matchCursorMaxModeFailure({ message: rawMessage }) : null;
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
  const isShownInStream = isTranscriptOwnedTurnError({ error: err });
  if (!isShownInStream && !isOwnFailure) {
    learnFromCliRefusal({
      get,
      providerId: provider,
      accountId: progress.accountId,
      plan: progress.plan,
      model: spawnModel,
      message: rawMessage,
    });
  }
  const cancelledBeforeFailure = cancelledRunIds.delete(runId);
  await recordTurnSpan({
    get,
    span: {
      ...turnSpanBase,
      endedAt: now(),
      endReason: cancelledBeforeFailure ? 'cancelled' : 'failed',
      touchedMountIds: touchedMountsForTurn(),
    },
  });
  void recordTurnFiles();
  const failure = classifyProviderError({ message: rawMessage });
  if (!cancelledBeforeFailure && !isShownInStream && !isOwnFailure) {
    feedAuthRefusal({ set, get, providerId: provider, runId, message: rawMessage });
  }
  const usageLimitResetAtMs =
    failure.kind === 'usage_limit' && failure.isOutOfCredit !== true
      ? limitResetAtOf({
          saidResetAtMs: failure.resetAtMs ?? null,
          limits: get().providerLimits[provider],
          nowMs: Date.now(),
        })
      : null;
  if (failure.kind === 'usage_limit') {
    set((state) => ({
      providerCooldowns: withProviderCooldown({
        cooldowns: state.providerCooldowns,
        provider,
        cooldownUntilMs: usageLimitResetAtMs,
      }),
    }));
  }
  if (failure.kind === 'rate_limit' && !cancelledBeforeFailure) {
    set((state) => ({
      providerStrikes: withProviderStrike({
        strikes: state.providerStrikes,
        provider,
        atMs: Date.now(),
      }),
    }));
  }
  const failureClass =
    cancelledBeforeFailure || isOwnFailure ? null : providerFailureOf({ message: rawMessage });
  if (failureClass !== null) {
    get().markProviderFailure({
      providerId: provider,
      failure: failureClass,
      resetAtMs: usageLimitResetAtMs,
    });
  }
  const fallbackRole = phaseDefinition?.role ?? KIND_TO_ROLE[earlyAgentKind];
  const preferredFallback = nextRoleModelChoice({
    role: fallbackRole,
    prefs: selectResolvedSettings({ state: get(), sessionId })?.roleModels ?? null,
    failed: { provider, model: spawnModel },
  });
  const plannedFallback =
    cancelledBeforeFailure || isAlreadySent || isOwnFailure
      ? null
      : planTurnFallback({
          failure: failure.kind,
          provider,
          model: spawnModel,
          connectedProviders,
          attempt: retry?.attempt ?? 0,
          wantsThinker: fallbackWantsThinker({ role: fallbackRole }),
          enabledProviders: liveEnabledProviders({ state: get(), sessionId }) ?? null,
          coolingDownProviders: providersCoolingDown({
            cooldowns: get().providerCooldowns,
            nowMs: Date.now(),
          }),
          hidden: selectBlockedModels({ state: get() }),
          refused: selectNoAccessModels({ state: get() }),
          cliVersions: Object.fromEntries(
            (get().providers ?? []).flatMap((entry) =>
              entry.version == null ? [] : [[entry.id, entry.version]],
            ),
          ),
          learned: get().cliRequirements ?? [],
          ...(preferredFallback != null && {
            preferred: {
              provider: preferredFallback.provider,
              model: preferredFallback.model,
            },
          }),
        });
  const fallbackPlan =
    childTurn !== null &&
    plannedFallback !== null &&
    (plannedFallback.provider !== provider || plannedFallback.model !== spawnModel)
      ? null
      : plannedFallback;
  const message = isAppError
    ? appTurnError.message
    : missingFolder !== null
      ? missingFolder.message
      : isLeaseLost
        ? leaseLostMessage({ folderName: ctx.inPlaceFolders[0]?.name ?? null })
        : maxModeFailure != null
          ? cursorMaxModeMessage(maxModeFailure)
          : resolveErrorTurnMessage({
              message: rawMessage,
              providerId: provider,
              identity: get().authResults?.[provider]?.identity ?? null,
              model: spawnModel,
              fallbackModel:
                fallbackPlan != null && fallbackPlan.provider === provider
                  ? fallbackPlan.model
                  : null,
            });
  const toldMessage = failure.kind === 'read_only_unheld' ? message : rawMessage;
  const retryTurn = async ({
    provider: retryProvider,
    model: retryModel,
    isSessionLost = false,
  }: RetryTarget) => {
    const retryState: TurnState = { kind: 'idle', lastActivityAt: now() };
    const retryDerived = applyAgentTurnState(set, sessionId, activeAgentId, retryState, now());
    await writeOwnedSessionState({
      sessionId,
      agentId: resolvedAgentId ?? activeAgentId,
      runId,
      state: retryDerived,
      updatedAt: now(),
    });
    return await runOnce({
      input: {
        sessionId,
        agentId: activeAgentId,
        content,
        ...(leadMovedContent !== undefined && { leadMovedContent }),
        ...answersOfAsks,
        ...confinement,
        ...(attachments !== undefined && { attachments }),
        ...(override !== undefined && { override }),
        ...(isForced === true ? { force: true } : {}),
        ...(origin !== undefined && { origin }),
        ...(ownText !== undefined && { ownText }),
        ...(turnTarget !== null && { mountTarget: turnTarget }),
        ...(folderTarget !== undefined && { folderTarget }),
        ...(copyPath !== null && { resolveCopyPath: copyPath }),
        ...(onStarted !== undefined && !progress.hasSpawned && { onStarted }),
        ...(onWritingUserText !== undefined && !progress.hasSpawned && { onWritingUserText }),
        ...(onSettled !== undefined && {
          onSettled: ({ earlierRunIds = [], ...settled }) =>
            onSettled({ ...settled, earlierRunIds: [runId, ...earlierRunIds] }),
        }),
        retry: {
          attempt: (retry?.attempt ?? 0) + (isSessionLost ? 0 : 1),
          provider: retryProvider,
          model: retryModel,
          attachmentRefs,
          ...((isSessionLost || retry?.isSessionLost === true) && { isSessionLost: true }),
        },
      },
      lease,
    });
  };
  if (fallbackPlan != null) {
    await updateProviderRunStatus(tauriDatabase, runId, {
      kind: 'failed',
      finishedAt: now(),
      error: toldMessage,
    });
    const isGenericPassthroughFailure =
      failure.kind === 'rate_limit' ||
      failure.kind === 'usage_limit' ||
      failure.kind === 'unreachable' ||
      failure.kind === 'read_only_unheld' ||
      failure.kind === 'other';
    if (!isGenericPassthroughFailure) {
      get().appendTurnEvent(activeAgentId, sessionId, {
        kind: 'error',
        runId,
        message,
        retryable: false,
        at: now(),
      });
    }
    const isNamedInRefusal =
      maxModeFailure == null &&
      failure.kind === 'cli_too_old' &&
      fallbackPlan.provider === provider;
    if (!isNamedInRefusal) {
      get().appendTurnEvent(activeAgentId, sessionId, {
        kind: 'decision_note',
        runId,
        message: fallbackNoticeMessage({
          provider,
          failure: failure.kind,
          plan: fallbackPlan,
        }),
        at: now(),
      });
    }
    return await retryTurn({ provider: fallbackPlan.provider, model: fallbackPlan.model });
  }
  const isContextFull =
    failure.kind === 'context_full' &&
    ctx.resumeSessionId !== undefined &&
    !cancelledBeforeFailure &&
    !isOwnFailure;
  const isResumeFailure =
    ctx.isLeadResume &&
    retry === undefined &&
    assistantText === '' &&
    !cancelledBeforeFailure &&
    !isOwnFailure &&
    !isAlreadySent;
  const isSessionLost =
    ctx.resumeSessionId !== undefined &&
    assistantText === '' &&
    !cancelledBeforeFailure &&
    !isOwnFailure &&
    isLostSessionError({ message: rawMessage });
  const isNewSessionNeeded = isContextFull || isResumeFailure || isSessionLost;
  if (isNewSessionNeeded) {
    await updateProviderRunStatus(tauriDatabase, runId, {
      kind: 'failed',
      finishedAt: now(),
      error: toldMessage,
    });
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'decision_note',
      runId,
      message: newSessionNoteOf({
        provider,
        isFull: isContextFull,
        isLost: isSessionLost,
        isLead: earlyAgentKind === 'auto',
      }),
      at: now(),
    });
    return await retryTurn({ provider, model: spawnModel, isSessionLost: true });
  }
  if (failure.kind === 'usage_limit' && !cancelledBeforeFailure) {
    const isAutoTurn =
      origin === 'delegation' ||
      (origin === 'mount-continuation' && (childTurn !== null || earlyAgentKind === 'auto'));
    const isOffered =
      usageLimitResetAtMs !== null &&
      !isAutoTurn &&
      (await get().recordLimitStop({
        stop: {
          runId,
          agentId: activeAgentId,
          sessionId,
          provider,
          resetAtMs: usageLimitResetAtMs,
          isScheduled: false,
          input: {
            sessionId,
            agentId: activeAgentId,
            content,
            ...answersOfAsks,
            ...confinement,
            ...(override !== undefined && { override }),
            ...(isForced === true ? { force: true } : {}),
            ...(origin !== undefined && { origin }),
            ...(ownText !== undefined && { ownText }),
            ...(turnTarget !== null && { mountTarget: turnTarget }),
            ...(folderTarget !== undefined && { folderTarget }),
            retry: {
              attempt: 0,
              provider,
              model: spawnModel,
              attachmentRefs,
              ...(retry?.isSessionLost === true && { isSessionLost: true }),
            },
          },
        },
      })) === 'offered';
    const resetWords = isOffered
      ? limitResetWordsOf({ resetAtMs: usageLimitResetAtMs, nowMs: Date.now() })
      : null;
    void get()
      .emitNotification({
        kind: 'error',
        severity: 'warning',
        title: 'Provider at its usage limit',
        body: usageLimitNoticeOf({
          provider,
          resetWords,
          isHeldByLead: origin === 'delegation' && childTurn !== null,
        }),
        sessionId,
        workspaceId: session.workspaceId,
        coalesceKey: `provider-usage-limit:${provider}`,
      })
      .catch(() => undefined);
  }
  const errorState: TurnState = {
    kind: 'error',
    message,
    failedAt: now(),
  };
  const derived = applyAgentTurnState(set, sessionId, activeAgentId, errorState, now());
  await writeOwnedSessionState({
    sessionId,
    agentId: resolvedAgentId ?? activeAgentId,
    runId,
    state: derived,
    updatedAt: now(),
  });
  await updateProviderRunStatus(tauriDatabase, runId, {
    kind: 'failed',
    finishedAt: now(),
    error: toldMessage,
  });
  const isRetriedFromItsRow = onWritingUserText !== undefined && !progress.hasSpawned;
  get().appendTurnEvent(activeAgentId, sessionId, {
    kind: 'error',
    runId,
    message,
    retryable: !isAlreadySent && !isRetriedFromItsRow,
    ...(missingFolder?.mountId != null && { mountId: missingFolder.mountId }),
    at: now(),
  });
  if (resolvedAgentId) {
    const isStoppedByUser =
      cancelledBeforeFailure &&
      (get().sessionPhaseRuns[sessionId] ?? []).some(
        (agent) => agent.id === resolvedAgentId && agent.status === 'stopped',
      );
    if (!isStoppedByUser) {
      await failOwnedRun({
        agentId: resolvedAgentId,
        runId,
        completedAt: now(),
      });
    }
    const refreshedRuns = await invokeAgentList(sessionId);
    set((state) => ({
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [sessionId]: refreshedRuns },
    }));
    void get().refreshUnreadWorkspaces();
  }
  progress.lastError = createTranscriptOwnedTurnError({ message: toldMessage, cause: err });
  progress.isCopyMissing = missingFolder?.isCopy === true;
  progress.failureReason = isAppError
    ? 'app_error'
    : missingFolder?.isInPlace === true
      ? 'folder_gone'
      : turnFailureReasonOf({ message: rawMessage });
  progress.providerFailure = failureClass;
  if (!cancelledBeforeFailure && assistantText.length > 0) {
    try {
      await captureMaterializeRequestsFromTurn({
        get,
        sessionId,
        agentId: activeAgentId,
        runId,
        assistantText,
        boundMountId: turnMountId,
      });
    } catch (materializationError) {
      get().appendTurnEvent(activeAgentId, sessionId, {
        kind: 'error',
        runId,
        message: `materialize failed: ${formatError(materializationError)}`,
        at: now(),
      });
    }
  }
  return null;
};
