import { getAutoTree } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { turnProfileOf } from './profile/turnProfileOf';
import { renderHandoff } from '@goodboy/core/handoff';
import { formatError } from '@goodboy/ui';
import type { AgentTurnSpan } from '@goodboy/types';
import { AGENT_KIND_DEFAULTS, kindWritesFiles } from '../../../features/session/agent-kind';
import { canCallGoodboy, noCallGuardOf } from '@goodboy/core/query-call';
import { isQueryBridgeServing } from '../../../features/integrations/queryBridge';
import { autoSystemPromptOf } from '../../runtime/auto/level/autoSystemPromptOf';
import { buildIntegrationsGuard } from './integrationsGuard';
import { isAutoChildTurn } from './isAutoChildTurn';
import { isOffered } from '../../../shared/platform/isOffered';
import { isWindows } from '../../../shared/platform/isWindows';
import { lendAudienceOf } from './lend/lendAudienceOf';
import { openTabsOf } from './lend/openTabsOf';
import { confinedRoleOf } from './confinedRoleOf';
import { readLentTabs } from './lend/readLentTabs';
import { buildProfileGuard, explainMoreTopicsFor } from './profileGuard';
import { isQuestionDelegate } from '../../../features/context/questionDelegate';
import { buildScopeGuard } from '../project-mounts/scopeGuard';
import {
  buildSessionLanguageGuard,
  resolveSessionLanguageGoal,
  sessionTranscriptOf,
  goalAnchorOf,
  type SessionLanguageAnchor,
} from './sessionLanguage';
import { beginTurnFileVersionCapture } from '../file-versions/captureTurnFileVersions';
import { readOutsideGoal } from '../../runtime/outsideText/readOutsideGoal';
import { applyHeuristicTitle } from './applyHeuristicTitle';
import { loadPreferredLanguage } from '../settings/loadPreferredLanguage';
import { fanOutChildKind } from '../agents/fanOutChildKind';
import { resolveCandidateMode } from '../resolve/resolveCandidateMode';
import { resumableResolveThreadIds } from '../resolve/resumableResolveThreadIds';
import { selectWritableMounts } from '../project-mounts/selectors';
import { isTurnWritableMount } from './turnWritableRoots';
import { createResolveCandidateWriter } from './createResolveCandidateWriter';
import { readFolderPurposes } from './readFolderPurposes';
import { isTurnShared } from './isTurnShared';
import { touchedMountIds } from './touchedMountIds';
import { beginTurnFileSets, recordTurnFileSets } from './turnFileSets';
import { composeAgentHandoff } from './composeAgentHandoff';
import type { GetFn, SetFn, TurnLease, TurnProgress, WithInput } from './types';
import { projectById } from '../projects/projectIndex';
import { accountIdOf } from '../providers/accountIdOf';
import { accountPlanOf } from '../providers/accountPlanOf';
import type { PreparedTurn } from './prepareTurn';
import type { RoutedTurn } from './routeTurn';
import type { LeasedTurn } from './leaseTurnWriter';
import type { StartedTurn } from './startTurnRun';
import type { BuiltPrompt } from './buildTurnPrompt';
import { maskCarriedKeys } from './carriedKeys/maskCarriedKeys';
import { resumeSessionIdOf } from './importedHistory/resumeSessionIdOf';
import { titleTextOf } from './applyHeuristicTitle/titleTextOf';

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  lease: TurnLease;
  ctx: WithInput & PreparedTurn & RoutedTurn & LeasedTurn & StartedTurn & BuiltPrompt;
}>;

export const buildTurnSpawn = async ({ set, get, lease, ctx }: Params) => {
  let resolvedPrompt = ctx.resolvedPrompt;
  const { sessionId, content, origin, handoff, resolveThreadIds } = ctx.input;
  const {
    session,
    workspaceProjects,
    rewriterCopy,
    activeMount,
    turnTarget,
    turnMountId,
    copyPath,
    copyBase,
    inPlaceFolders,
    isReadOnlyAnswer,
    hasFolderLease,
    workingDir,
    now,
    activeAgentId,
    activeAgent,
    userTurnText,
    attachmentRefs,
    phaseDefinition,
    phaseWorkflowRunId,
    handoffEarlierSteps,
    provider,
    model,
    rawEffort,
    effortFlag,
    route,
    isCopyTurn,
    runId,
    isFirstTurn,
    isHandoffTurn,
    agentRowEarly,
    earlyAgentKind,
    turnRole,
    childRoutingBlock,
    clusterBoundary,
    goalAttachments,
    verbosityHint,
    handoffBodyLayers,
  } = ctx;
  const resolveAttemptId =
    earlyAgentKind === 'resolver' && agentRowEarly !== null
      ? await get().recordResolveAttempt({
          sessionId,
          agent: agentRowEarly,
          provider,
          model,
          effort: rawEffort,
          instructions: resolvedPrompt,
          phase: 'running',
          mountTarget: turnTarget,
          threadIds:
            resolveThreadIds ??
            resumableResolveThreadIds({
              rows: get().sessionResolveThreads[sessionId] ?? [],
              agent: agentRowEarly,
            }),
          ...(copyPath !== null && { copyPath }),
          ...(copyBase !== null && { copyBase }),
          candidateMode: isCopyTurn
            ? 'propose'
            : resolveCandidateMode({
                agents: get().sessionPhaseRuns[sessionId] ?? [],
                resolverId: activeAgentId,
                isOperatorTurn: origin === 'operator',
              }),
        })
      : undefined;
  lease.attemptId = resolveAttemptId;
  const progress: TurnProgress = {
    hasSpawned: false,
    hasCalledTool: false,
    assistantText: '',
    providerThreadId: activeAgent?.providerSessionId ?? null,
    receivedProviderError: false,
    receivedStreamError: false,
    lastError: null,
    accountId: accountIdOf({ providers: get().providers, providerId: provider }),
    plan: accountPlanOf({ state: get(), providerId: provider }),
    streamFailure: null,
    failureReason: null,
    isCopyMissing: false,
    providerFailure: null,
    turnWasCancelled: false,
    filesTouchedThisTurn: new Set<string>(),
    editedPathsThisTurn: new Set<string>(),
  };
  const resolveCandidateWriter = createResolveCandidateWriter({
    persist: async () => {
      if (resolveAttemptId === undefined || agentRowEarly === null) {
        return;
      }
      await get().persistResolveTurn({
        sessionId,
        agent: agentRowEarly,
        assistantText: progress.assistantText,
        isCandidate: true,
        attemptId: resolveAttemptId,
      });
    },
  });
  const resumeSessionId = resumeSessionIdOf({
    origin,
    agent: agentRowEarly,
    kind: earlyAgentKind,
    provider,
    isLeadResume: ctx.isLeadResume,
    isSessionLost: ctx.input.retry?.isSessionLost === true,
  });

  const preferredLanguage = await loadPreferredLanguage({ get, workspaceId: session.workspaceId });
  const anchorText = get().sessionLanguageAnchor[sessionId] ?? '';
  const languageTranscript = sessionTranscriptOf({
    state: get(),
    sessionId,
    isLastTextMachine: origin !== 'operator',
  });
  const outsideGoal = await readOutsideGoal({ db: tauriDatabase, sessionId });
  const languageAnchor: SessionLanguageAnchor =
    anchorText.length > 0
      ? { source: 'message', text: anchorText }
      : goalAnchorOf({
          transcript: languageTranscript,
          outside: outsideGoal,
          hasLinkedTask: (get().sessionExternalTasks[sessionId] ?? []).length > 0,
          text: resolveSessionLanguageGoal({
            session,
            transcript: languageTranscript,
            workflows: get().phaseTemplates[session.workspaceId] ?? [],
            ...(agentRowEarly?.workflowRunId != null && {
              workflowRunId: agentRowEarly.workflowRunId,
            }),
          }),
        });

  const kindSystemPrompt =
    earlyAgentKind === 'auto'
      ? await autoSystemPromptOf({ sessionId, agentId: activeAgentId, state: get() })
      : AGENT_KIND_DEFAULTS[earlyAgentKind].systemPrompt;

  const scopeMounts =
    rewriterCopy !== null || copyPath !== null
      ? []
      : selectWritableMounts({ state: get(), sessionId });
  const activeProject =
    activeMount !== undefined ? projectById(get().projects, activeMount.projectId) : undefined;
  const isSessionDirScope = activeProject?.kind === 'folder';
  const notifySnapshotFailure = async ({
    stage,
    message,
  }: {
    stage: 'begin' | 'finalize' | 'persist';
    message: string;
  }) => {
    await get().emitNotification({
      kind: 'error',
      severity: 'warning',
      title: "Couldn't capture a recoverable file version for this turn",
      body: `stage: ${stage}. details: ${message}`,
      sessionId,
      workspaceId: session.workspaceId,
    });
  };
  const turnFileVersionCapture = isSessionDirScope
    ? await beginTurnFileVersionCapture({
        sessionId,
        sessionDir: workingDir,
        runId,
        onFailure: notifySnapshotFailure,
      })
    : null;
  const lendRole = confinedRoleOf({
    input: ctx.input,
    agent: agentRowEarly,
    childTurn: ctx.childTurn,
  });
  const isAutoChild = isAutoChildTurn({
    input: ctx.input,
    confinedRole: lendRole,
    childTurn: ctx.childTurn,
  });
  const canCall = canCallGoodboy({ provider, isWindows: isWindows() });
  const isBridgeServing = canCall && (await isQueryBridgeServing());
  const folderPurposes = await readFolderPurposes({ get, folders: inPlaceFolders });
  const scopeGuard = buildScopeGuard({
    workingDir,
    projects: workspaceProjects,
    mounts: scopeMounts,
    activeMountId: turnMountId,
    isBridgeServing,
    isWindows: isWindows(),
    isSessionDirScope,
    isAutoChild,
    inPlaceFolders: inPlaceFolders.map((folder) => ({
      folder,
      purpose: folderPurposes[folder.id] ?? null,
    })),
    canWrite:
      kindWritesFiles({ kind: earlyAgentKind }) &&
      !isReadOnlyAnswer &&
      (inPlaceFolders.length === 0 || hasFolderLease),
  });
  const languageGuard = buildSessionLanguageGuard({
    anchor: languageAnchor,
    preferred: preferredLanguage,
  });
  const githubMode = get().githubStatus?.mode;
  const isGithubConnected = githubMode === 'pat' || githubMode === 'gh-cli';
  const integrationsGuard = buildIntegrationsGuard({
    providers: [
      ...(get().workspaceIntegrations[session.workspaceId] ?? []).map(
        (integration) => integration.provider,
      ),
      ...(isGithubConnected ? (['github'] as const) : []),
    ],
    isBridgeServing: isBridgeServing && earlyAgentKind !== 'auto',
    isWindows: isWindows(),
    isAutoChild,
  });
  const lendAudience = lendAudienceOf({
    confinedRole: lendRole,
    isAutoChild,
  });
  const { buildLendGuard } = await import('./lend/lendGuard');
  const lendGuard = buildLendGuard({
    audience: lendAudience,
    lent:
      isBridgeServing && (lendAudience === 'lead' || lendAudience === 'reader')
        ? await readLentTabs({ get, sessionId })
        : [],
    open: openTabsOf({ state: get(), sessionId }),
    isBridgeServing,
    canWork: isOffered({ thing: 'agentsInBrowser' }),
    isWindows: isWindows(),
  });
  const tree =
    ctx.childTurn === null
      ? null
      : await getAutoTree({ db: tauriDatabase, treeId: ctx.childTurn.treeId });
  const profile = await turnProfileOf({
    db: tauriDatabase,
    state: get(),
    workspaceId: session.workspaceId,
    guidedAgentId: tree?.rootAgentId ?? agentRowEarly?.id ?? null,
  });
  const profileAudience =
    agentRowEarly !== null && isQuestionDelegate({ agent: agentRowEarly })
      ? 'questionDelegate'
      : turnRole;
  const profileGuard = buildProfileGuard({ profile, audience: profileAudience });
  const explainMoreTopics = explainMoreTopicsFor({ profile, audience: profileAudience });
  const noCallGuard = noCallGuardOf({ canCall, isWindows: isWindows() });
  const guards = [
    scopeGuard,
    languageGuard,
    integrationsGuard,
    lendGuard,
    noCallGuard,
    profileGuard,
  ]
    .filter((block) => block.length > 0)
    .join('\n\n');
  const renderedHandoff = await maskCarriedKeys({
    get,
    agentId: activeAgentId,
    treeId: ctx.childTurn?.treeId ?? null,
    isLead: earlyAgentKind === 'auto',
    provider,
    model,
    saidNow: ctx.input.retry === undefined ? (ctx.input.ownText ?? '') : '',
    sent: renderHandoff({
      ...handoffBodyLayers,
      provider,
      guards,
      roleInstructions: kindSystemPrompt ?? '',
    }),
  });
  const fullSystemPrompt = renderedHandoff.system;
  resolvedPrompt = renderedHandoff.message;

  if (isHandoffTurn) {
    try {
      await get().recordAgentHandoff({
        handoff: composeAgentHandoff({
          get,
          session,
          sessionId,
          agentId: activeAgentId,
          agentKind: earlyAgentKind,
          draft: handoff,
          content: userTurnText,
          step: phaseDefinition,
          workflowRunId: phaseWorkflowRunId ?? agentRowEarly?.workflowRunId ?? null,
          earlierSteps: handoffEarlierSteps,
          attachments: attachmentRefs,
          goalAttachments,
          mounts: scopeMounts,
          rules: {
            scope: scopeGuard,
            language: languageGuard,
            integrations: integrationsGuard,
            replies: verbosityHint,
            routing: childRoutingBlock,
            cluster: clusterBoundary === null ? '' : clusterBoundary.block,
          },
          profile: profileGuard,
          roleInstructions: kindSystemPrompt ?? '',
          rendered: renderedHandoff,
          provider,
          createdAt: now(),
        }),
      });
    } catch (error) {
      console.warn(`[handoff] ${activeAgentId}: ${formatError(error)}`);
    }
  }

  const isChildOfFanOut =
    agentRowEarly !== null &&
    fanOutChildKind({
      agent: agentRowEarly,
      runs: get().sessionPhaseRuns[sessionId] ?? [],
      agentKindOverride: get().agentKindOverride,
    }) !== null;
  const titleText = titleTextOf({
    titleSource: ctx.input.titleSource,
    content,
    taskTitle: get().sessionExternalTasks[sessionId]?.[0]?.title ?? '',
  });
  if (isFirstTurn && !isChildOfFanOut && titleText.trim() !== '') {
    void applyHeuristicTitle({
      set,
      get,
      sessionId,
      agentId: activeAgentId,
      prompt: titleText,
      preferredLanguage,
    });
  }

  const turnSpanBase: Omit<AgentTurnSpan, 'endedAt' | 'endReason' | 'touchedMountIds'> = {
    runId,
    agentId: activeAgentId,
    sessionId,
    workspaceId: session.workspaceId,
    workflowRunId: phaseWorkflowRunId ?? agentRowEarly?.workflowRunId ?? null,
    stepRole: turnRole,
    provider,
    model,
    effort: effortFlag ?? null,
    route,
    startedAt: now(),
  };
  const turnMounts = scopeMounts.filter(isTurnWritableMount);
  const touchedMountsForTurn = () =>
    touchedMountIds({
      mounts: turnMounts,
      workingDir,
      editedPaths: Array.from(progress.editedPathsThisTurn),
    });
  const turnFilesBefore = beginTurnFileSets({ mounts: turnMounts });
  const recordTurnFiles = () =>
    recordTurnFileSets({
      reportError: get().reportError,
      sessionId,
      runId,
      projects: get().projects,
      begun: turnFilesBefore,
      onRecorded: () => void get().refreshTurnFiles({ sessionId }),
      isShared: () =>
        isTurnShared({ get, sessionId, agentId: activeAgentId, startedAt: turnSpanBase.startedAt }),
    });
  return {
    resolveAttemptId,
    progress,
    resolveCandidateWriter,
    resumeSessionId,
    isSessionDirScope,
    notifySnapshotFailure,
    turnFileVersionCapture,
    fullSystemPrompt,
    turnSpanBase,
    touchedMountsForTurn,
    recordTurnFiles,
    explainMoreTopics,
    resolvedPrompt,
  };
};

export type BuiltSpawn = Awaited<ReturnType<typeof buildTurnSpawn>>;
