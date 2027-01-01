import { acpAgentIdOf, providerFlags } from '@goodboy/core/providers';
import {
  composeHandoffBody,
  renderCurrentPlan,
  type HandoffBodyLayers,
} from '@goodboy/core/handoff';
import {
  buildClaudeFlags,
  grantsForTurnOf,
  resolveModeFor,
  type ClaudeFlagSet,
} from '@goodboy/core/permissions';
import type { PermissionRule } from '@goodboy/types';
import { invokePermissionRuleList } from '../../../features/permissions/permissions';
import { tauriDatabase } from '../../../shared/lib/db';
import { readSessionToolMode } from '../../runtime/auto/level/readSessionToolMode';
import { composeChildRoutingPrompt } from '../../../features/workflows/composeChildRoutingPrompt';
import { workflowAvailabilitySnapshot } from '../../../features/workflows/workflowAvailabilitySnapshot';
import { workspacePolicyAvailability } from '../providerLimits/workspacePolicyAvailability';
import { runProviderPool } from '../../../features/workflows/runProviderPool';
import { verbosityDirective } from '../../../features/settings/verbosity';
import { KIND_TO_ROLE } from '../../../features/session/agent-kind';
import { contextWarningOf } from './contextLoad/contextWarningOf';
import { lastTurnTokensOf } from './contextLoad/lastTurnTokensOf';
import { joinDeliveryParts } from '@goodboy/core/auto';
import { buildPriorTurnsBlock, contextPreambleParts, PRIOR_TURNS_BUDGET_TOKENS } from './preamble';
import { handoffNoticeMessage } from './handoffNoticeMessage';
import { redactSecrets } from '../../../shared/utils/redactSecrets';
import { figmaFrameReach } from '../../../features/session/figmaLink/figmaFrameReach';
import { FIGMA_FRAME_SLOT_KEY } from '../../../features/session/figmaLink/figmaFrameSlotKey';
import { figmaFrameAccessOf } from '../figma-reads/figmaFrameAccessOf';
import { movedProviderOf } from './movedProviderOf';
import { attachmentAbsolutePathOf } from '../attachments/attachmentAbsolutePathOf';
import { buildGoalAttachmentsBlock } from './turnHelpers';
import { hintImagesForStep } from './hintImages/hintImagesForStep';
import { resolveTurnAudience } from './turnAudience';
import { framedSlotsOf } from '../../runtime/outsideText/framedSlotsOf';
import { briefSlotsOf } from './sharedContext/briefSlotsOf';
import { AUTO_CONFINED_ROLE, confinedRoleOf } from './confinedRoleOf';
import { isAutoChildTurn } from './isAutoChildTurn';
import { clusterBoundaryMarker, composeClusterBoundary } from '../workflows/clusterImplementation';
import { selectResolvedSettings } from '../overrides/selectResolvedSettings';
import { fullTranscriptOf } from '../transcripts/fullTranscriptOf';
import { fanOutChildKind } from '../agents/fanOutChildKind';
import type { GetFn, WithInput } from './types';
import type { PreparedTurn } from './prepareTurn';
import type { RoutedTurn } from './routeTurn';
import type { LeasedTurn } from './leaseTurnWriter';
import type { StartedTurn } from './startTurnRun';
import { selectBlockedModels } from '../providers/selectBlockedModels';
import { activePlanOf } from './activePlanOf';
import { isLeadResumeOf } from './leadResume/isLeadResumeOf';
import { isWholeTextDue } from './leadResume/isWholeTextDue';
import { leadResumePromptOf } from './leadResume/leadResumePromptOf';
import { hasRunOnOtherProvider } from './priorTurns/hasRunOnOtherProvider';
import { resumeSessionIdOf } from './importedHistory/resumeSessionIdOf';
import { isHistoryReplayed } from './priorTurns/isHistoryReplayed';
import { replayedEventsOf } from './priorTurns/replayedEventsOf';

type Params = Readonly<{
  get: GetFn;
  ctx: WithInput & PreparedTurn & RoutedTurn & LeasedTurn & StartedTurn;
}>;

export const buildTurnPrompt = async ({ get, ctx }: Params) => {
  let resolvedPrompt = ctx.resolvedPrompt;
  const { sessionId } = ctx.input;
  const { session, activeAgentId, phaseDefinition, provider, model, turnAgentKind } = ctx;
  const permissionOnceAllows = grantsForTurnOf({
    grants: ctx.input.permissionOnceAllows ?? [],
    nameOnlyAgent: providerFlags({ id: provider }).hasAcpAgent
      ? acpAgentIdOf({ model: ctx.spawnModel })
      : null,
  });
  const providerInfo = get().providers.find((p) => p.id === provider);

  const permissionMode = resolveModeFor({
    provider,
    mode: await readSessionToolMode({ db: tauriDatabase, session }),
  });
  let claudeFlags: Partial<ClaudeFlagSet> & { readonly onceAllows?: ReadonlyArray<string> } = {
    permissionMode,
  };
  let effectiveRules: ReadonlyArray<PermissionRule> = [];
  if (provider === 'anthropic') {
    try {
      const [globalRules, workspaceRules, sessionRules] = await Promise.all([
        invokePermissionRuleList({ scope: 'global' }),
        invokePermissionRuleList({ scope: 'workspace', workspaceId: session.workspaceId }),
        invokePermissionRuleList({ scope: 'session', sessionId }),
      ]);
      effectiveRules = [...globalRules, ...workspaceRules, ...sessionRules];
      const flags = buildClaudeFlags({
        rules: effectiveRules,
        scope: { workspaceId: session.workspaceId, sessionId },
        permissionMode,
      });
      claudeFlags = {
        allowedTools: flags.allowedTools,
        ...(permissionOnceAllows.length > 0 && { onceAllows: permissionOnceAllows }),
        disallowedTools: flags.disallowedTools,
        permissionMode: flags.permissionMode,
      };
    } catch (err) {
      console.error(
        'permission rule load failed; using session permission mode with no rules',
        err,
      );
      claudeFlags = {
        allowedTools: [],
        ...(permissionOnceAllows.length > 0 && { onceAllows: permissionOnceAllows }),
        disallowedTools: [],
        permissionMode,
      };
    }
  }

  if (providerFlags({ id: provider }).hasAcpAgent && permissionOnceAllows.length > 0) {
    claudeFlags = { permissionMode, allowedTools: permissionOnceAllows };
  }

  const sharedSlots = framedSlotsOf({ slots: get().sessionSlots[sessionId] ?? [] });

  const agentRowEarly =
    (get().sessionPhaseRuns[sessionId] ?? []).find((s) => s.id === activeAgentId) ?? null;
  const earlyAgentKind = turnAgentKind;
  const isLeadResume = isLeadResumeOf({
    input: ctx.input,
    agent: agentRowEarly,
    provider,
    kind: earlyAgentKind,
  });
  const hasRunElsewhere = await hasRunOnOtherProvider({
    get,
    sessionId,
    agentId: activeAgentId,
    provider,
  });
  const isNewsEnough = isLeadResume && !(await isWholeTextDue({ get, agentId: activeAgentId }));
  if (isNewsEnough && ctx.input.leadResumeContent !== undefined) {
    resolvedPrompt = leadResumePromptOf({
      prompt: resolvedPrompt,
      content: ctx.input.content,
      resumeContent: ctx.input.leadResumeContent,
    });
  }
  if (!isLeadResume && hasRunElsewhere && ctx.input.leadMovedContent !== undefined) {
    resolvedPrompt = leadResumePromptOf({
      prompt: resolvedPrompt,
      content: ctx.input.content,
      resumeContent: ctx.input.leadMovedContent,
    });
  }
  const turnRole = phaseDefinition?.role ?? KIND_TO_ROLE[earlyAgentKind];
  const audience = await resolveTurnAudience({ sessionId, role: turnRole });
  const confinedRole = confinedRoleOf({
    input: ctx.input,
    agent: agentRowEarly,
    childTurn: ctx.childTurn,
  });
  const slotFilter = briefSlotsOf({
    input: ctx.input,
    confinedRole,
    childTurn: ctx.childTurn,
    slots: audience.slots,
  });
  const linkedFigmaUrl = sharedSlots.find((slot) => slot.key === FIGMA_FRAME_SLOT_KEY)?.value ?? '';
  const figmaFrameUrl = linkedFigmaUrl === '' ? null : linkedFigmaUrl;
  const figmaAccess =
    figmaFrameUrl === null
      ? undefined
      : await figmaFrameAccessOf({
          get,
          sessionId,
          url: figmaFrameUrl,
          isReachable: await figmaFrameReach({
            provider,
            workingDir: ctx.workingDir,
            permissionMode,
          }),
        });
  const isFigmaStillLinked =
    get().sessionSlots[sessionId]?.find((slot) => slot.key === FIGMA_FRAME_SLOT_KEY)?.value ===
    figmaFrameUrl;
  const openPreamble = joinDeliveryParts({
    parts: contextPreambleParts({
      sharedSlots,
      contextItems: audience.items,
      isLead: confinedRole === AUTO_CONFINED_ROLE,
      figmaFrameUrl: isFigmaStillLinked ? figmaFrameUrl : null,
      ...(isFigmaStillLinked && figmaAccess !== undefined && { figmaAccess }),
      ...(slotFilter !== undefined && { slotFilter }),
    }),
  });

  const contextPreamble = hasRunElsewhere ? redactSecrets({ text: openPreamble }) : openPreamble;

  const isLeadChild = isAutoChildTurn({
    input: ctx.input,
    confinedRole,
    childTurn: ctx.childTurn,
  });
  const childRoutingBlock = isLeadChild
    ? ''
    : composeChildRoutingPrompt({
        role: turnRole,
        hidden: selectBlockedModels({ state: get() }),
        availability: workflowAvailabilitySnapshot({
          providers: get().providers,
          cooldowns: get().providerCooldowns,
          alerts: get().budgetAlerts ?? [],
          hidden: selectBlockedModels({ state: get() }),
          sessionId,
          isRunBudgetBlocked: false,
          nowMs: Date.now(),
          ...workspacePolicyAvailability({ state: get(), sessionId }),
          providerPool: runProviderPool({
            sessions: get().sessions,
            sessionId,
            workflowRunId: agentRowEarly?.workflowRunId,
          }),
        }),
      });

  const isClusterChild =
    agentRowEarly !== null &&
    fanOutChildKind({
      agent: agentRowEarly,
      runs: get().sessionPhaseRuns[sessionId] ?? [],
      agentKindOverride: get().agentKindOverride,
    }) === 'cluster';
  const clusterBoundary = isClusterChild
    ? {
        marker: clusterBoundaryMarker(activeAgentId),
        block: composeClusterBoundary(activeAgentId),
      }
    : null;

  const isKickoff =
    agentRowEarly?.providerSessionId === undefined &&
    (get().transcripts[activeAgentId] ?? []).length === 0;
  if (agentRowEarly?.workflowRunId != null) {
    await get().loadGoalAttachments({ type: 'workflow_run', id: agentRowEarly.workflowRunId });
  }
  const goalAttachments = [
    ...(get().sessionAttachments[sessionId] ?? []),
    ...(agentRowEarly?.workflowRunId
      ? (get().workflowRunAttachments[agentRowEarly.workflowRunId] ?? [])
      : []),
  ];
  const hintImages = ctx.isHandoffTurn
    ? hintImagesForStep({ get, session, agent: agentRowEarly, attachments: goalAttachments })
    : null;
  const generalAttachmentsBlock = buildGoalAttachmentsBlock(
    earlyAgentKind,
    goalAttachments
      .filter((att) => hintImages?.attachmentIds.has(att.id) !== true)
      .map((att) => ({
        ...att,
        relPath:
          attachmentAbsolutePathOf({
            relPath: att.relPath,
            worktreeDir: null,
            scratchDir: get().sessionScratchDirs[sessionId] ?? null,
          }) ?? att.relPath,
      })),
    { isKickoff },
  );
  const goalAttachmentsBlock = [hintImages?.text ?? '', generalAttachmentsBlock]
    .filter((block) => block !== '')
    .join('\n\n');

  const { origin } = ctx.input;
  const isSessionLost = ctx.input.retry?.isSessionLost === true;
  const resumeSessionId = resumeSessionIdOf({
    origin,
    agent: agentRowEarly,
    kind: earlyAgentKind,
    provider,
    isLeadResume,
    isSessionLost,
  });
  const isReplayed = isHistoryReplayed({
    provider,
    origin,
    kind: earlyAgentKind,
    resumeSessionId,
    isSessionLost,
  });
  const priorTurns = isReplayed
    ? buildPriorTurnsBlock({
        transcripts: replayedEventsOf({
          provider,
          events: await fullTranscriptOf({ get, agentId: activeAgentId }),
        }),
        maxTokens: PRIOR_TURNS_BUDGET_TOKENS,
        provider,
      })
    : null;

  const agentRowForVerbosity =
    (get().sessionPhaseRuns[sessionId] ?? []).find((r) => r.id === activeAgentId) ?? null;
  const effectiveVerbosity =
    phaseDefinition?.verbosity ??
    agentRowForVerbosity?.verbosity ??
    selectResolvedSettings({ state: get(), sessionId })?.defaultVerbosity ??
    'normal';
  const verbosityHint = verbosityDirective(effectiveVerbosity);
  const handoffMessage = resolvedPrompt;
  const currentPlan =
    earlyAgentKind === 'planner' ? activePlanOf({ get, sessionId, agentId: activeAgentId }) : null;
  const handoffBodyLayers: HandoffBodyLayers = {
    message: handoffMessage,
    contextPreamble,
    childRouting: childRoutingBlock,
    clusterBoundary,
    currentPlan: currentPlan === null ? '' : renderCurrentPlan(currentPlan),
    goalAttachments: goalAttachmentsBlock,
    priorTurns: priorTurns?.text ?? '',
    verbosity: verbosityHint,
  };
  resolvedPrompt = composeHandoffBody(handoffBodyLayers);

  const isMovedTurn =
    ctx.isHandoffTurn ||
    movedProviderOf({
      history: get().agentRunHistory[activeAgentId] ?? [],
      routing: get().runRouting[activeAgentId] ?? {},
      provider,
    });
  const handoffNotice =
    priorTurns === null || !isMovedTurn
      ? null
      : handoffNoticeMessage({
          carriedTurns: priorTurns.carried,
          leftOutTurns: priorTurns.leftOut,
          isShortened: priorTurns.isShortened,
          hasPlan: currentPlan !== null,
          noteCount: audience.items.length,
        });
  if (handoffNotice !== null) {
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'decision_note',
      runId: ctx.runId,
      message: handoffNotice,
      at: ctx.now(),
    });
  }

  const warning = contextWarningOf({
    prompt: resolvedPrompt,
    heldTokens:
      resumeSessionId === undefined || isReplayed
        ? null
        : lastTurnTokensOf({
            telemetry: get().sessionTelemetry[sessionId] ?? [],
            runIds: get().agentRunHistory[activeAgentId] ?? [],
            provider,
          }),
    model,
  });
  if (warning !== null) {
    void get()
      .emitNotification({
        kind: 'error',
        severity: 'warning',
        title: 'Context near the limit',
        body: warning,
        sessionId,
        workspaceId: session.workspaceId,
        coalesceKey: `context-soft-cap:${sessionId}`,
      })
      .catch(() => undefined);
  }
  return {
    providerInfo,
    claudeFlags,
    effectiveRules,
    agentRowEarly,
    earlyAgentKind,
    turnRole,
    childRoutingBlock,
    clusterBoundary,
    goalAttachments,
    verbosityHint,
    handoffBodyLayers,
    resolvedPrompt,
    isLeadResume,
  };
};

export type BuiltPrompt = Awaited<ReturnType<typeof buildTurnPrompt>>;
