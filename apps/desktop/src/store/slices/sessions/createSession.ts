import { CHECK_STATE } from '../notifications/errorRecovery';
import { DEFAULT_SESSION_PROVIDER_PREFERENCE, firstOnProvider } from '@goodboy/core/providers';
import { FAIL_CLOSED_PERMISSION_MODE } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type {
  Agent,
  AttachmentInput,
  IsoDateTime,
  EffortLevel,
  ProjectId,
  ProviderId,
  Session,
  SessionId,
  SessionExternalTask,
  SessionExternalTaskProvider,
  SessionProviderPreference,
  TurnState,
  WorkflowId,
  WorkflowRunId,
  WorkspaceId,
} from '@goodboy/types';
import {
  insertSession,
  getWorkspaceById,
  listProjectsForWorkspace,
  upsertSessionExternalTask,
  setSetting as dbSetSetting,
  upsertContextSlot,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { invokeAgentInsert } from '../../../features/workflows/workflows';
import { AGENT_KIND_META, type AgentKind } from '../../../features/session/agent-kind';
import { SETTING_LAST_SESSION_ID } from '../../../features/settings/settings';
import { workSurfaceFocus } from '../session-view/workSurfaceFocus';
import { clampTitle } from './titleLimit';
import { preSpawnWorkflowAgents } from '../workflows/preSpawnWorkflowAgents';
import { persistOrchestrationStop } from '../workflows/orchestrateNextStep';
import { workflowAvailabilitySnapshot } from '../../../features/workflows/workflowAvailabilitySnapshot';
import { workspacePolicyAvailability } from '../providerLimits/workspacePolicyAvailability';
import { discardUncreatedSession } from './discardUncreatedSession';
import { rememberMaterializationSeed } from './materializationSeeds';
import { mountTaskFolders } from '../project-mounts/mountTaskFolders';
import { taskLinkedProjectIds } from './taskLinkedProjectIds';
import { resolveSessionProject } from './resolveSessionProject';
import type { GetFn, SetFn } from './types';
import { resolveScopedSettings } from '../overrides/selectResolvedSettings';
import { scopedRoutingScope } from '../agents/scopedKindRouting';
import { scopedKindRouting } from '../agents/scopedKindRouting';
import { selectBlockedModels } from '../providers/selectBlockedModels';

type ExternalTaskInput = {
  provider: SessionExternalTaskProvider;
  projectId?: ProjectId;
  externalId: string;
  identifier: string;
  url: string;
  title: string;
};

type Input = {
  workspaceId: WorkspaceId;
  projectId?: ProjectId;
  additionalProjectIds?: ReadonlyArray<ProjectId>;
  projectReason?: string;
  goal: string;
  title?: string;
  branchPrefix?: string;
  branchSlug?: string;
  existingBranch?: string;
  fallbackRef?: string;
  existingWorktreePath?: string;
  isGoalBranchIgnored?: boolean;
  providerPreference?: SessionProviderPreference;
  workflowId?: WorkflowId;
  autoRun?: boolean;
  firstAgentKind?: AgentKind;
  firstAgentModel?: string;
  kickoffPrompt?: string;
  externalTasks?: ReadonlyArray<ExternalTaskInput>;
  attachmentInputs?: ReadonlyArray<AttachmentInput>;
  omitGoalSlot?: boolean;
  shouldPickFolders?: boolean;
};

export const createSession = (set: SetFn, get: GetFn) => {
  return async ({
    workspaceId,
    projectId,
    additionalProjectIds,
    projectReason,
    goal,
    title,
    branchPrefix,
    branchSlug,
    existingBranch,
    fallbackRef,
    existingWorktreePath,
    isGoalBranchIgnored = false,
    providerPreference,
    workflowId,
    autoRun,
    firstAgentKind,
    firstAgentModel: requestedModel,
    kickoffPrompt,
    externalTasks,
    attachmentInputs,
    omitGoalSlot = false,
    shouldPickFolders = false,
  }: Input): Promise<{ session: Session }> => {
    const [workspace, projects] = await Promise.all([
      getWorkspaceById({ db: tauriDatabase, id: workspaceId }),
      listProjectsForWorkspace({ db: tauriDatabase, workspaceId }),
    ]);
    if (workspace === null) {
      throw new Error(`workspace not found: ${workspaceId}`);
    }
    const project = projectId !== undefined ? resolveSessionProject({ projects, projectId }) : null;
    const extraProjects = Array.from(new Set(additionalProjectIds ?? []))
      .filter((extraId) => extraId !== project?.id)
      .map((extraId) => resolveSessionProject({ projects, projectId: extraId }));

    const trimmedPrefix = branchPrefix?.trim();
    const trimmedBranchSlug = branchSlug?.trim();
    const trimmedExisting = existingBranch?.trim();
    const trimmedFallbackRef = fallbackRef?.trim();
    const sessionId = crypto.randomUUID() as SessionId;
    const existingSeparator = trimmedExisting?.lastIndexOf('/') ?? -1;
    const existingPrefix =
      existingSeparator > 0 ? trimmedExisting?.slice(0, existingSeparator) : undefined;
    rememberMaterializationSeed({
      sessionId,
      seed: {
        ...(trimmedPrefix !== undefined && trimmedPrefix !== ''
          ? { branchPrefix: trimmedPrefix }
          : existingPrefix !== undefined
            ? { branchPrefix: existingPrefix }
            : {}),
        ...(trimmedBranchSlug !== undefined && trimmedBranchSlug !== ''
          ? { sessionSlug: trimmedBranchSlug }
          : trimmedExisting !== undefined && trimmedExisting !== ''
            ? { sessionSlug: trimmedExisting }
            : {}),
        ...(trimmedExisting !== undefined && trimmedExisting !== ''
          ? { existingBranch: trimmedExisting }
          : {}),
        ...(trimmedFallbackRef !== undefined && trimmedFallbackRef !== ''
          ? { fallbackRef: trimmedFallbackRef }
          : {}),
        ...(existingWorktreePath !== undefined ? { existingWorktreePath } : {}),
        ...(isGoalBranchIgnored ? { isGoalBranchIgnored } : {}),
      },
    });

    if (!get().workspaceOverrides[workspaceId]) {
      await get()
        .loadWorkspaceOverrides(workspaceId)
        .catch(() => undefined);
    }
    const workspaceOverrides = get().workspaceOverrides[workspaceId] ?? null;
    const workspacePolicy = workspaceOverrides?.providerPool ?? null;
    const inheritedDefaultProvider =
      firstOnProvider({ policy: workspacePolicy }) ??
      workspaceOverrides?.defaultProviderId ??
      DEFAULT_SESSION_PROVIDER_PREFERENCE.defaultProvider;
    const inheritedPreference: SessionProviderPreference = {
      ...DEFAULT_SESSION_PROVIDER_PREFERENCE,
      defaultProvider: inheritedDefaultProvider,
    };

    const workspacePermissionMode =
      get().workspaces.find((candidate) => candidate.id === workspaceId)?.defaultPermissionMode ??
      FAIL_CLOSED_PERMISSION_MODE;

    const now = new Date().toISOString() as IsoDateTime;
    const initialState: TurnState = { kind: 'draft' };
    const sessionAutoRun = autoRun === true;
    const runAutoRun = sessionAutoRun && workflowId !== undefined;
    const workflowRunId =
      workflowId !== undefined ? (crypto.randomUUID() as WorkflowRunId) : undefined;
    const session: Session = {
      id: sessionId,
      workspaceId,
      goal: clampTitle((title ?? goal).trim()),
      state: initialState,
      contextSlots: [],
      providerPreference: providerPreference ?? inheritedPreference,
      permissionMode: workspacePermissionMode,
      workflowRuns:
        workflowId !== undefined && workflowRunId !== undefined
          ? [
              {
                id: workflowRunId,
                workflowId,
                ordinal: 0,
                currentStep: 0,
                autoRun: runAutoRun,
                triggerMode: 'immediate' as const,
                executionMode: 'static' as const,
                createdAt: now,
              },
            ]
          : [],
      autoRun: sessionAutoRun,
      titleUserEdited: false,
      createdAt: now,
      updatedAt: now,
    };
    await insertSession(tauriDatabase, session);
    set((state) => ({
      sessions:
        state.currentWorkspaceId === workspaceId ? [session, ...state.sessions] : state.sessions,
      projects: [...(project === null ? [] : [project]), ...extraProjects].reduce(
        (known, candidate) =>
          known.some((entry) => entry.id === candidate.id) ? known : [...known, candidate],
        state.projects,
      ),
      sessionWorktrees: { ...state.sessionWorktrees, [session.id]: [] },
      sessionProjectMounts: { ...state.sessionProjectMounts, [session.id]: [] },
      sessionBranches: { ...state.sessionBranches, [session.id]: '' },
    }));
    if (project != null) {
      try {
        await get().ensureProjectMounted({
          sessionId: session.id,
          projectId: project.id,
          reason:
            trimmedExisting !== undefined && trimmedExisting !== ''
              ? `adopted existing branch ${trimmedExisting}`
              : (projectReason ?? 'the session works in this folder'),
          taskIdentifiers: (externalTasks ?? []).map((task) => task.identifier),
        });
      } catch (error) {
        await discardUncreatedSession({ set, sessionId: session.id });
        throw error;
      }
    }
    for (const extra of extraProjects) {
      try {
        await get().ensureProjectMounted({
          sessionId: session.id,
          projectId: extra.id,
          reason: projectReason ?? 'the session works in this folder',
          taskIdentifiers: [],
        });
      } catch (error) {
        await discardUncreatedSession({ set, sessionId: session.id });
        throw error;
      }
    }
    if (shouldPickFolders) {
      set((state) => ({
        projects: [
          ...state.projects,
          ...projects.filter(
            (candidate) => !state.projects.some((known) => known.id === candidate.id),
          ),
        ],
      }));
      const picked = await mountTaskFolders({
        get,
        sessionId: session.id,
        projects,
        pinnedProjectIds: [
          ...(project === null ? [] : [project.id]),
          ...extraProjects.map((extra) => extra.id),
        ],
        linkedProjectIds: taskLinkedProjectIds({
          state: get(),
          workspaceId,
          tasks: externalTasks ?? [],
          projects,
        }),
        text: goal,
        reason: 'the task needs this folder',
        agentId: null,
        turnRunId: null,
        taskIdentifiers: (externalTasks ?? []).map((task) => task.identifier),
      });
      const firstFailure = picked.failed[0];
      if (firstFailure !== undefined) {
        void get().reportError({
          recovery: CHECK_STATE,
          severity: 'warning',
          title: `Couldn't add ${firstFailure.project.name} to this session`,
          error: picked.failed
            .map(
              ({ project: failedProject, error }) => `${failedProject.name}: ${formatError(error)}`,
            )
            .join('\n'),
          sessionId: session.id,
        });
      }
    }

    const externalTaskRows: Array<SessionExternalTask> = [];
    const failedTaskLinks: Array<{ readonly identifier: string; readonly error: unknown }> = [];
    const createdMounts = (get().sessionProjectMounts[session.id] ?? []).filter(
      (mount) => mount.branch !== '',
    );
    const [onlyCreatedMount] = createdMounts;
    const firstMountId =
      createdMounts.find((mount) => project != null && mount.projectId === project.id)?.mountId ??
      (createdMounts.length === 1 && onlyCreatedMount !== undefined
        ? onlyCreatedMount.mountId
        : null);
    for (const externalTask of externalTasks ?? []) {
      const taskProjectId = externalTask.projectId ?? project?.id ?? null;
      const branch =
        createdMounts.find((mount) => mount.projectId === taskProjectId)?.branch ??
        createdMounts[0]?.branch ??
        null;
      const row: SessionExternalTask = {
        sessionId: session.id,
        ...(externalTask.projectId != null ? { projectId: externalTask.projectId } : {}),
        ...(branch === null ? {} : { branch }),
        provider: externalTask.provider,
        externalId: externalTask.externalId,
        identifier: externalTask.identifier,
        url: externalTask.url,
        title: externalTask.title,
        createdAt: now,
      };
      try {
        await upsertSessionExternalTask({ db: tauriDatabase, task: row });
        externalTaskRows.push(row);
      } catch (error) {
        failedTaskLinks.push({ identifier: externalTask.identifier, error });
      }
    }
    const firstFailedLink = failedTaskLinks[0];
    if (firstFailedLink !== undefined) {
      void get().reportError({
        recovery: CHECK_STATE,
        severity: 'warning',
        title:
          failedTaskLinks.length === 1
            ? `Couldn't link ${firstFailedLink.identifier} to this session`
            : `Couldn't link ${failedTaskLinks.length} tasks to this session`,
        error: failedTaskLinks
          .map(({ identifier, error }) => `${identifier}: ${formatError(error)}`)
          .join('\n'),
        sessionId: session.id,
      });
    }
    for (const row of externalTaskRows) {
      await get().recordSessionEvent({
        sessionId: session.id,
        kind: 'external_task_created',
        payload: {
          provider: row.provider,
          externalId: row.externalId,
          identifier: row.identifier,
          title: row.title,
          url: row.url,
          ...(row.projectId != null ? { projectId: row.projectId } : {}),
        },
      });
    }

    const goalText = omitGoalSlot ? '' : goal.trim();
    if (goalText.length > 0) {
      await upsertContextSlot(tauriDatabase, session.id, {
        key: 'goal',
        value: goalText,
        enabled: true,
      });
    }

    let prespawnedRuns: ReadonlyArray<Agent>;
    let firstStepPromptPrefix = '';
    const agentModelOverrides: Record<string, string> = {};
    const agentKindOverrides: Record<string, string> = {};
    const agentProviderOverrides: Record<string, ProviderId> = {};
    const agentEffortOverrides: Record<string, EffortLevel> = {};

    const creationSettings = resolveScopedSettings({
      state: get(),
      workspaceId,
      projectId: project?.id ?? null,
      sessionId: null,
      defaultProviderId: session.providerPreference.defaultProvider,
    });
    const workspaceVerbositySeed = creationSettings.defaultVerbosityOverride ?? undefined;
    const roleModels = creationSettings.roleModels;

    if (workflowId) {
      const templates = get().phaseTemplates[workspaceId] ?? [];
      const template = templates.find((t) => t.id === workflowId) ?? null;
      const sortedSteps = template ? [...template.steps].sort((a, b) => a.ordinal - b.ordinal) : [];

      if (sortedSteps.length > 0) {
        const spawned = await preSpawnWorkflowAgents({
          sessionId: session.id,
          ...(workflowRunId !== undefined && { workflowRunId }),
          steps: sortedSteps,
          mountId: firstMountId,
          baseOrdinal: 0,
          defaultProvider: session.providerPreference.defaultProvider,
          roleModels,
          scope: scopedRoutingScope({ state: get(), settings: creationSettings }),
          sessionModel: session.modelOverride ?? null,
          sessionEffort: session.effort ?? null,
          ...(workspaceVerbositySeed != null && { defaultVerbosity: workspaceVerbositySeed }),
          availability: workflowAvailabilitySnapshot({
            providers: get().providers ?? [],
            cooldowns: get().providerCooldowns ?? {},
            alerts: get().budgetAlerts ?? [],
            hidden: selectBlockedModels({ state: get() }),
            sessionId: session.id,
            isRunBudgetBlocked: false,
            nowMs: Date.now(),
            ...workspacePolicyAvailability({ state: get(), sessionId: session.id }),
          }),
        });
        if (spawned.blocked.length > 0 && workflowRunId !== undefined) {
          const firstBlocked = spawned.blocked[0]!;
          await persistOrchestrationStop({
            set,
            sessionId: session.id,
            workflowRunId,
            stop: { kind: 'failure', message: firstBlocked.reason },
          });
        }
        Object.assign(agentModelOverrides, spawned.modelOverrides);
        Object.assign(agentKindOverrides, spawned.kindOverrides);
        Object.assign(agentProviderOverrides, spawned.providerOverrides);
        Object.assign(agentEffortOverrides, spawned.effortOverrides);
        firstStepPromptPrefix = sortedSteps[0]!.promptPrefix;
        prespawnedRuns = spawned.agents;
      } else {
        const fallback = await invokeAgentInsert({
          sessionId: session.id,
          ...(workflowRunId !== undefined && { workflowRunId }),
          ordinal: 0,
          name: 'agent 1',
          status: 'pending',
          ...(firstMountId !== null && { mountId: firstMountId }),
          ...(workspaceVerbositySeed && { verbosity: workspaceVerbositySeed }),
        });
        prespawnedRuns = [fallback];
      }
    } else if (firstAgentKind !== undefined) {
      const agentName = AGENT_KIND_META[firstAgentKind].label.toLowerCase();
      const firstRouting = scopedKindRouting({
        state: get(),
        settings: creationSettings,
        kind: firstAgentKind,
      });
      const model = requestedModel ?? firstRouting.model;
      const singleAgent = await invokeAgentInsert({
        sessionId: session.id,
        ordinal: 0,
        name: agentName,
        status: 'pending',
        kind: firstAgentKind,
        ...(firstMountId !== null && { mountId: firstMountId }),
        ...(workspaceVerbositySeed && { verbosity: workspaceVerbositySeed }),
      });
      if (model !== null) {
        agentModelOverrides[singleAgent.id] = model;
      }
      if (requestedModel == null) {
        agentProviderOverrides[singleAgent.id] = firstRouting.provider;
      }
      agentKindOverrides[singleAgent.id] = firstAgentKind;
      prespawnedRuns = [singleAgent];
    } else {
      prespawnedRuns = [];
    }

    const firstAgent = prespawnedRuns[0] ?? null;
    const transcriptEntries: Record<string, ReadonlyArray<never>> = {};
    const turnStateEntries: Record<string, { kind: 'draft' }> = {};
    for (const agent of prespawnedRuns) {
      transcriptEntries[agent.id] = [];
      turnStateEntries[agent.id] = { kind: 'draft' };
    }

    set((state) => ({
      currentSessionId: session.id,
      sessionSummary: null,
      sessionExternalTasks: {
        ...state.sessionExternalTasks,
        [session.id]: externalTaskRows,
      },
      sessionSlots: {
        ...state.sessionSlots,
        [session.id]: goalText.length > 0 ? [{ key: 'goal', value: goalText, enabled: true }] : [],
      },
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [session.id]: prespawnedRuns },
      sessionWorkflows: {
        ...state.sessionWorkflows,
        [session.id]: (() => {
          if (workflowId == null) {
            return [];
          }
          const templates = state.phaseTemplates[workspaceId] ?? [];
          const tpl = templates.find((t) => t.id === workflowId);
          return tpl ? [tpl] : [];
        })(),
      },
      ...workSurfaceFocus({
        sessionId: session.id,
        focus: {
          kind: 'session-created',
          agentId: firstAgent?.id ?? null,
        },
        activeLens: state.activeLens,
        selectedAgentId: state.selectedAgentId,
      }),
      transcripts: { ...state.transcripts, ...transcriptEntries },
      messages: { ...state.messages, [session.id]: [] },
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [session.id]: [] },
      sessionPlans: { ...state.sessionPlans, [session.id]: [] },
      agentTurnState: { ...state.agentTurnState, ...turnStateEntries },
      agentModelOverride: { ...get().agentModelOverride, ...agentModelOverrides },
      agentKindOverride: { ...get().agentKindOverride, ...agentKindOverrides },
      agentProviderOverride: { ...get().agentProviderOverride, ...agentProviderOverrides },
      agentEffortOverride: { ...get().agentEffortOverride, ...agentEffortOverrides },
    }));
    await dbSetSetting(tauriDatabase, SETTING_LAST_SESSION_ID, session.id);

    if (attachmentInputs && attachmentInputs.length > 0) {
      await get().addGoalAttachments({ type: 'session', id: session.id }, attachmentInputs);
    }

    if (workflowId) {
      void get().reprocessGoalForWorkflow(session.id);
    }

    const trimmedKickoffPrompt = kickoffPrompt?.trim();
    if (firstStepPromptPrefix.length > 0) {
      void get().sendTurn({ sessionId: session.id, content: firstStepPromptPrefix });
    } else if (firstAgent != null && trimmedKickoffPrompt != null && trimmedKickoffPrompt !== '') {
      void get().sendTurn({ sessionId: session.id, content: trimmedKickoffPrompt });
    } else if (firstAgentKind && firstAgentKind !== 'generic' && goalText.length > 0) {
      void get().sendTurn({ sessionId: session.id, content: goalText });
    }

    return { session };
  };
};
