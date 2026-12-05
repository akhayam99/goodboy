import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { scribeKeyOf } from '../../../store/slices/scribe/scribeKeyOf';
import type {
  Agent,
  MountId,
  PlanId,
  Session,
  SessionEvent,
  SessionProjectMount,
  Workflow,
} from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessionOpenQuestions, useSessionPlans } from '../../../store';
import { isResumableAfterRestart } from '../isResumableAfterRestart';
import { mountRequestOf } from '../../../store/slices/project-mounts/mountRowModel';
import {
  changedCount,
  distanceAhead,
  distanceBehind,
  isWorkingTreeClean,
} from '../../../shared/lib/gitStatus';
import { branchPushStateOf } from '../../../shared/lib/branchPushState';
import { useCheckChains } from '../hooks/useCheckChains';
import { useSettledMoves } from '../hooks/useSettledMoves';
import { useSettledMounts } from '../hooks/useSettledMounts';
import { useReviewMountId } from '../hooks/useReviewMountId';
import type { SettledRow } from '../nextSettleState';
import { useCheckSignals } from '../hooks/useCheckSignals';
import { useScriptSignals } from '../hooks/useScriptSignals';
import { useTurnSignals } from '../hooks/useTurnSignals';
import { idleMountsOf } from '../signals/idleMountsOf';
import { nextScriptRulesOf } from '../signals/nextScriptRulesOf';
import { mergedAtOf } from '../signals/mergedAtOf';
import { mergedMountsOf } from '../signals/mergedMountsOf';
import { isMountInUse } from '../../../store/slices/branch-cleanup/mountInUse';
import type { NextStepSignals, SignalQuietAgent } from '../nextStepSignals';
import { deriveNextSteps } from '../deriveNextSteps';
import { workflowHasOpenQuestions } from '../../context/openQuestionsGate';
import { planOwnerOf } from '../../plans/planOwnerOf';
import { isPlanHeldByAuto } from '../../auto/isPlanHeldByAuto';
import { splitWorkflowRuns, type AttachedRun } from '../../workflows/activeWorkflowRuns';
import type { WorkflowAdvanceState } from '../../workflows/advanceGate';
import { useAttachedWorkflowRuns } from '../../workflows/useAttachedWorkflowRuns';
import { useWorkflowAdvanceStates } from '../../workflows/useWorkflowAdvanceStates';
import { useWorktreeStatuses } from '../../session/hooks/useWorktreeStatuses';
import { useAgentKindOverrides } from '../../session/hooks/useAgentKindOverrides';
import { AGENT_KIND_META, classifyAgent } from '../../session/agent-kind';
import {
  type SuggestionAgent,
  type SuggestionCheckOutcome,
  type SuggestionFailedCheck,
  type SuggestionRebaseRequest,
} from '../deriveNextSteps';
import { useReviewTally } from '../../resolve/useReviewTally';
import { toMountEvents } from '../../../store/slices/project-mounts/materializationProposals';
import { pendingAgentSignal } from '../pendingAgentSignal';
import { useNextStepOutcomes } from '../useNextStepOutcomes';
import { shouldDemote } from '../nextStepGates';
import { scribeRequestOf } from '../scribeRequestOf';
import { SUGGESTION_KINDS, type NextMove, type SuggestionKind } from '../types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { askingAutoRootOf } from '../../auto/askingAutoRootOf';
import type { TrackerMove } from '../../../store/slices/tracker-moves/types';
import { useTrackerMoveCheck } from '../hooks/useTrackerMoveCheck';
import { useSeriesStrips } from '../../../shared/hooks/useSeriesStrips';

type Params = {
  readonly session: Session;
  readonly agents?: ReadonlyArray<Agent>;
  readonly withRebase?: boolean;
  readonly shownQuestionIds?: ReadonlySet<string>;
};

type FromParams = Params & {
  readonly attachedRuns: ReadonlyArray<AttachedRun>;
  readonly advanceByRunId: ReadonlyMap<string, WorkflowAdvanceState>;
  readonly isActivityShown?: boolean;
};

const NO_SHOWN_QUESTIONS: ReadonlySet<string> = new Set();

const NO_TRACKER_MOVES: ReadonlyArray<TrackerMove> = [];

type MergedFact = {
  readonly mountId: MountId;
  readonly prNumber: number | null;
  readonly mergedAt: string | null;
};

type ProjectNameParams = {
  readonly mount: SessionProjectMount;
};

const NO_FAILED_CHECKS: ReadonlyArray<SuggestionFailedCheck> = [];

const NO_CHECK_OUTCOMES: ReadonlyArray<SuggestionCheckOutcome> = [];

type LatestRebaseRequestsParams = {
  readonly events: ReadonlyArray<SessionEvent>;
  readonly agents: ReadonlyArray<Agent>;
};

type RebaseRequestKeyParams = {
  readonly mountId: string | null;
  readonly projectId: string;
};

type RebaseTargetIdParams = {
  readonly mountId: string;
};

const NO_TARGETS: ReadonlyArray<{ readonly worktreePath: string; readonly baseBranch?: string }> =
  [];

const rebaseRequestKey = ({ mountId, projectId }: RebaseRequestKeyParams): string =>
  mountId == null ? `project:${projectId}` : `mount:${mountId}`;

const rebaseTargetId = ({ mountId }: RebaseTargetIdParams): string => `mount:${mountId}`;

const latestRebaseRequests = ({
  events,
  agents,
}: LatestRebaseRequestsParams): ReadonlyMap<string, SuggestionRebaseRequest> => {
  const requests = new Map<string, SuggestionRebaseRequest>();
  const agentsById = new Map<string, Agent>(agents.map((agent) => [agent.id, agent]));
  for (const event of events) {
    const projectId = event.payload?.projectId;
    if (event.kind !== 'rebase_requested' || projectId == null) {
      continue;
    }
    const agentId = event.payload?.agentId ?? null;
    const agent = agentId == null ? null : (agentsById.get(agentId) ?? null);
    requests.set(rebaseRequestKey({ mountId: event.payload?.mountId ?? null, projectId }), {
      behind: event.payload?.behind ?? null,
      baseBranch: event.payload?.branch ?? null,
      agentStatus: agent?.status ?? null,
    });
  }
  return requests;
};

export const useNextStepSignalsFrom = ({
  session,
  agents,
  withRebase = true,
  shownQuestionIds = NO_SHOWN_QUESTIONS,
  attachedRuns,
  advanceByRunId,
  isActivityShown = true,
}: FromParams): NextStepSignals => {
  const sessionId = session.id;
  const storedAgents = useAppStore(
    (state) => state.sessionPhaseRuns[sessionId] ?? (EMPTY_ARRAY as ReadonlyArray<Agent>),
  );
  const effectiveAgents = agents ?? storedAgents;
  const plans = useSessionPlans(sessionId);
  const openQuestions = useSessionOpenQuestions(sessionId);
  const autoTreeViews = useAppStore((state) => state.autoTreeViews[sessionId] ?? EMPTY_ARRAY);
  const { active, agentsByRunId } = useMemo(
    () => splitWorkflowRuns({ attachedRuns, agents: effectiveAgents }),
    [attachedRuns, effectiveAgents],
  );
  const planConsumptions = useAppStore(
    useShallow((state) => plans.map((plan) => state.planConsumptions[plan.id] ?? EMPTY_ARRAY)),
  );
  const github = useAppStore((state) => state.sessionGithub[sessionId] ?? null);
  const fixableCount = useReviewTally({ sessionId }).fixable;
  const reviewMountId = useReviewMountId({ sessionId });
  const mounts = useAppStore(
    (state) =>
      state.sessionProjectMounts[sessionId] ?? (EMPTY_ARRAY as ReadonlyArray<SessionProjectMount>),
  );
  const scribeWork = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        mounts.flatMap((mount) => {
          const key = scribeKeyOf({ mountId: mount.mountId, kind: 'pr' });
          const work = state.scribeWork[key];
          return work === undefined ? [] : [[key, work] as const];
        }),
      ),
    ),
  );
  const inUseMountKey = useAppStore((state) =>
    mounts
      .filter((mount) => isMountInUse({ state, sessionId, mountId: mount.mountId }))
      .map((mount) => mount.mountId)
      .join(','),
  );
  const goneMountKey = useAppStore((state) =>
    (state.sessionMounts?.[sessionId] ?? EMPTY_ARRAY)
      .filter((view) => view.diskState === 'missing' || view.diskState === 'removed')
      .map((view) => view.id)
      .join(','),
  );
  const recommendedWorkflow = useAppStore(
    useShallow((state) => {
      const templates = state.phaseTemplates[session.workspaceId] ?? EMPTY_ARRAY;
      const library = templates.find((template) => template.origin === 'library');
      return library == null ? null : { id: library.id, name: library.name };
    }),
  );
  const templates = useAppStore(
    (state) =>
      state.phaseTemplates[session.workspaceId] ?? (EMPTY_ARRAY as ReadonlyArray<Workflow>),
  );
  const agentKindOverride = useAgentKindOverrides({ agents: effectiveAgents });
  const blockedAgentIds = useAppStore(
    useShallow((state) =>
      effectiveAgents
        .filter((agent) => state.agentTurnState[agent.id]?.kind === 'blocked')
        .map((agent) => agent.id),
    ),
  );
  const blockedTranscripts = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        blockedAgentIds.map((agentId) => [agentId, state.transcripts[agentId] ?? EMPTY_ARRAY]),
      ),
    ),
  );
  const mountGithubByMountId = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        mounts.map((mount) => [mount.mountId, state.mountGithub[mount.mountId] ?? null]),
      ),
    ),
  );
  const cleanupProposals = useAppStore(
    (state) => state.mountCleanupProposals[sessionId] ?? EMPTY_ARRAY,
  );
  const trackerMoves = useAppStore((state) => state.trackerMoves[sessionId] ?? NO_TRACKER_MOVES);
  useTrackerMoveCheck({ sessionId });
  const seriesStrips = useSeriesStrips({ sessionId });
  const { completedMountIds, rebaseMounts, settledBranches, settledMountIds } = useSettledMounts({
    sessionId,
    mounts,
  });
  const checkChains = useCheckChains({ sessionId, rebaseMounts });
  const projects = useAppStore(
    useShallow((state) =>
      state.projects.filter((project) => mounts.some((mount) => mount.projectId === project.id)),
    ),
  );
  const events = useAppStore(
    (state) => state.sessionEvents?.[sessionId] ?? (EMPTY_ARRAY as ReadonlyArray<SessionEvent>),
  );
  const targets = useMemo(
    () =>
      withRebase
        ? rebaseMounts.map((mount) => ({
            worktreePath: mount.worktreePath,
            baseBranch:
              mount.baseBranch ?? projectById(projects, mount.projectId)?.baseBranch ?? undefined,
          }))
        : NO_TARGETS,
    [projects, rebaseMounts, withRebase],
  );
  const worktreeStatuses = useWorktreeStatuses({ targets });
  const outcomeRead = useNextStepOutcomes({ sessionId });
  const { outcomes, loadedFor } = outcomeRead;
  const loadedDismissed = useAppStore((state) => state.sessionDismissedNextSteps[sessionId]);
  const dismissedFingerprints =
    loadedFor === sessionId || loadedDismissed === undefined
      ? outcomeRead.dismissedFingerprints
      : loadedDismissed;
  const setSessionDismissedNextSteps = useAppStore((state) => state.setSessionDismissedNextSteps);
  useEffect(() => {
    if (loadedFor === sessionId) {
      setSessionDismissedNextSteps({ sessionId, fingerprints: dismissedFingerprints });
    }
  }, [dismissedFingerprints, loadedFor, sessionId, setSessionDismissedNextSteps]);
  const demotedKinds = useMemo(() => {
    const now = () => Date.now();
    const demoted = new Set<SuggestionKind>();
    for (const kind of SUGGESTION_KINDS) {
      if (shouldDemote({ kind, outcomes, now })) {
        demoted.add(kind);
      }
    }
    return demoted;
  }, [outcomes]);

  const checkSignals = useCheckSignals({ session, mounts: rebaseMounts });
  const turnSignals = useTurnSignals({ sessionId, agents: effectiveAgents });
  const wantedMountIds = useMemo(
    () =>
      rebaseMounts
        .filter(
          (mount) =>
            (checkSignals.failedChecks[mount.mountId]?.length ?? 0) > 0 ||
            turnSignals.turnFiles.some(
              (entry) =>
                entry.mountId === mount.mountId &&
                nextScriptRulesOf({ paths: entry.paths }).length > 0,
            ),
        )
        .map((mount) => mount.mountId),
    [checkSignals.failedChecks, rebaseMounts, turnSignals.turnFiles],
  );
  const scriptSignals = useScriptSignals({ sessionId, mounts: rebaseMounts, wantedMountIds });
  const mergedFactsJson = useAppStore((state) =>
    JSON.stringify(
      completedMountIds.flatMap((mountId) => {
        const request = mountRequestOf({ state, mountId });
        return request !== null && request.state === 'merged'
          ? [
              {
                mountId,
                prNumber: request.number,
                mergedAt: mergedAtOf({ state, mountId, provider: request.provider }),
              },
            ]
          : [];
      }),
    ),
  );
  const mergedFacts = useMemo(
    (): ReadonlyArray<MergedFact> => JSON.parse(mergedFactsJson),
    [mergedFactsJson],
  );

  return useMemo((): NextStepSignals => {
    const consumedPlanIds = new Set<PlanId>();
    for (let planIndex = 0; planIndex < plans.length; planIndex += 1) {
      const plan = plans[planIndex];
      if (plan == null) {
        continue;
      }
      const consumptionAgents = new Set(
        (planConsumptions[planIndex] ?? []).map((consumption) => consumption.agentId),
      );
      if (
        effectiveAgents.some(
          (agent) => agent.workflowRunId != null && consumptionAgents.has(agent.id),
        )
      ) {
        consumedPlanIds.add(plan.id);
      }
    }
    const rebaseRequests = latestRebaseRequests({ events, agents: effectiveAgents });
    const offScreenQuestions = openQuestions
      .filter((question) => question.status === 'open' && !shownQuestionIds.has(question.id))
      .sort((first, second) => first.createdAt.localeCompare(second.createdAt));
    const firstOffScreen = offScreenQuestions[0] ?? null;
    const proposedMountIds = new Set<string>(cleanupProposals.map((proposal) => proposal.mountId));
    const projectNameOf = ({ mount }: ProjectNameParams): string =>
      projectById(projects, mount.projectId)?.name ?? mount.mountName;
    return {
      sessionId,
      workflowRuns: active.map(({ run, workflow }) => {
        const advance = advanceByRunId.get(run.id);
        return {
          id: run.id,
          title: run.title ?? workflow.name,
          advanceState: {
            kind: advance?.kind ?? 'blocked',
            stepId: advance?.kind === 'ready' ? advance.step.id : undefined,
          },
          isRunning: (agentsByRunId.get(run.id) ?? []).some((agent) => agent.status === 'running'),
        };
      }),
      plans: plans.map((plan) => {
        const creator = effectiveAgents.find((agent) => agent.id === plan.agentId) ?? null;
        const workflow =
          creator?.stepId == null
            ? null
            : (attachedRuns.find(({ workflow: candidate }) =>
                candidate.steps.some((step) => step.id === creator.stepId),
              )?.workflow ?? null);
        return {
          id: plan.id,
          title: plan.title,
          status: plan.status,
          isOwnedByRun:
            planOwnerOf({
              plan,
              agents: effectiveAgents,
              runs: session.workflowRuns,
              templates,
            }) !== null || isPlanHeldByAuto({ views: autoTreeViews, planId: plan.id }),
          creatorHasOpenQuestions:
            workflow == null
              ? openQuestions.some((question) => question.status === 'open')
              : workflowHasOpenQuestions({ questions: openQuestions, workflowId: workflow.id }),
        };
      }),
      consumedPlanIds,
      openQuestionCount: offScreenQuestions.length,
      firstOpenQuestion:
        firstOffScreen == null
          ? null
          : { id: firstOffScreen.id, createdByAgentId: firstOffScreen.createdByAgentId ?? null },
      questionsRootAgentId: askingAutoRootOf({
        views: autoTreeViews,
        questions: offScreenQuestions,
      }),
      hasPullRequest: github?.pr != null,
      eligibleThreadCount: fixableCount,
      reviewMountId,
      mountEvents: toMountEvents({ events }),
      projects: withRebase
        ? rebaseMounts.map((mount) => {
            const project = projectById(projects, mount.projectId) ?? null;
            const status = worktreeStatuses.get(mount.worktreePath) ?? null;
            const mountId = mount.mountId;
            const mountRequest = rebaseRequests.get(
              rebaseRequestKey({ mountId, projectId: mount.projectId }),
            );
            const projectRequest = rebaseRequests.get(
              rebaseRequestKey({ mountId: null, projectId: mount.projectId }),
            );
            return {
              id: rebaseTargetId({ mountId }),
              mountId,
              projectId: mount.projectId,
              projectName: project?.name ?? mount.mountName,
              branch: mount.branch,
              worktreePath: mount.worktreePath,
              baseBranch: mount.baseBranch ?? project?.baseBranch ?? 'main',
              mainDistance:
                status == null ? null : distanceBehind({ distance: status.mainDistance }),
              isClean:
                status == null ? null : isWorkingTreeClean({ workingTree: status.workingTree }),
              changedCount:
                status == null ? null : changedCount({ workingTree: status.workingTree }),
              rebaseRequest: mountRequest ?? projectRequest ?? null,
              rebaseStop:
                status?.inProgress === 'rebase'
                  ? {
                      conflicts:
                        status.workingTree.kind === 'known' ? status.workingTree.unmerged : 0,
                    }
                  : null,
            };
          })
        : [],
      agents: effectiveAgents.map((agent) => {
        const kind = classifyAgent({
          agent: { kind: agent.kind, name: agent.name ?? agent.id },
          override: agentKindOverride[agent.id] ?? null,
        });
        return {
          id: agent.id,
          label: AGENT_KIND_META[kind].noun,
          roleKind: kind,
          status: agent.status,
          workflowRunId: agent.workflowRunId ?? null,
          ...(agent.sourceKind !== undefined && { sourceKind: agent.sourceKind }),
          ordinal: agent.ordinal,
          ...(agent.mountId !== undefined && { mountId: agent.mountId }),
          pendingSignal: pendingAgentSignal({
            events: blockedTranscripts[agent.id] ?? EMPTY_ARRAY,
          }),
          isStoppedByRestart: isResumableAfterRestart({
            agent,
            runs: effectiveAgents,
            views: autoTreeViews,
            workflowRuns: session.workflowRuns,
          }),
        };
      }) satisfies ReadonlyArray<SuggestionAgent>,
      mounts: withRebase
        ? rebaseMounts.map((mount) => {
            const project = projectById(projects, mount.projectId) ?? null;
            const status = worktreeStatuses.get(mount.worktreePath) ?? null;
            const githubState = mountGithubByMountId[mount.mountId] ?? null;
            return {
              mountId: mount.mountId,
              projectId: mount.projectId,
              projectName: project?.name ?? mount.mountName,
              branch: mount.branch,
              worktreePath: mount.worktreePath,
              push: status == null ? null : branchPushStateOf({ status }),
              aheadOfBase: status == null ? null : distanceAhead({ distance: status.mainDistance }),
              isClean:
                status == null ? null : isWorkingTreeClean({ workingTree: status.workingTree }),
              pr: githubState?.pr ?? null,
              fetchedAt: githubState?.fetchedAt ?? null,
              ...scribeRequestOf({ scribeWork, mountId: mount.mountId }),
              failedChecks: checkSignals.failedChecks[mount.mountId] ?? NO_FAILED_CHECKS,
              checks: checkSignals.checks[mount.mountId] ?? NO_CHECK_OUTCOMES,
            };
          })
        : [],
      checkChains,
      settledBranches,
      settledMountIds,
      cleanupProposals: cleanupProposals.map((proposal) => ({
        requestId: proposal.requestId,
        mountId: proposal.mountId,
        projectName: projectById(projects, proposal.projectId)?.name ?? proposal.branch,
        branch: proposal.branch,
        prNumber: proposal.request?.prNumber ?? null,
        sizeBytes: proposal.sizeBytes,
        isArchived: proposal.reason === 'archive',
      })),
      trackerMoves,
      seriesStrips,
      isActivityShown,
      hasGoal: session.goal.trim() !== '',
      hasEverAttachedWorkflow: attachedRuns.some(({ run }) => run.discardedAt == null),
      recommendedWorkflow,
      dismissedFingerprints,
      demotedKinds,
      checkLogs: checkSignals.checkLogs,
      scripts: scriptSignals.scripts,
      scriptRuns: scriptSignals.scriptRuns,
      turnFiles: turnSignals.turnFiles,
      quietAgents: effectiveAgents.flatMap((agent): ReadonlyArray<SignalQuietAgent> => {
        const quietMs = turnSignals.quietByAgent[agent.id];
        if (quietMs === undefined) {
          return [];
        }
        const kind = classifyAgent({
          agent: { kind: agent.kind, name: agent.name ?? agent.id },
          override: agentKindOverride[agent.id] ?? null,
        });
        return [{ agentId: agent.id, label: AGENT_KIND_META[kind].noun, quietMs }];
      }),
      goneMountIds: new Set<string>(goneMountKey === '' ? [] : goneMountKey.split(',')),
      inUseMountIds: new Set<string>(inUseMountKey === '' ? [] : inUseMountKey.split(',')),
      mergedMounts: mergedMountsOf({
        mounts,
        merged: mergedFacts,
        proposedMountIds,
        projectNameOf,
      }),
      idleMounts: withRebase
        ? idleMountsOf({
            mounts: rebaseMounts,
            touches: turnSignals.touches,
            proposedMountIds,
            projectNameOf,
            facts: rebaseMounts.map((mount) => {
              const status = worktreeStatuses.get(mount.worktreePath) ?? null;
              const pr = mountGithubByMountId[mount.mountId]?.pr ?? null;
              return {
                mountId: mount.mountId,
                isRepo: projectById(projects, mount.projectId)?.kind === 'repo',
                isClean:
                  status == null ? null : isWorkingTreeClean({ workingTree: status.workingTree }),
                push: status == null ? null : branchPushStateOf({ status }),
                hasOpenPr: pr !== null && pr.state !== 'merged' && pr.state !== 'closed',
              };
            }),
          })
        : [],
    };
  }, [
    checkSignals,
    scriptSignals,
    turnSignals,
    mergedFacts,
    mounts,
    dismissedFingerprints,
    active,
    advanceByRunId,
    agentKindOverride,
    autoTreeViews,
    inUseMountKey,
    goneMountKey,
    agentsByRunId,
    attachedRuns,
    blockedTranscripts,
    checkChains,
    cleanupProposals,
    trackerMoves,
    seriesStrips,
    settledBranches,
    settledMountIds,
    demotedKinds,
    effectiveAgents,
    events,
    github,
    scribeWork,
    mountGithubByMountId,
    openQuestions,
    recommendedWorkflow,
    session.goal,
    session.workflowRuns,
    templates,
    planConsumptions,
    plans,
    projects,
    rebaseMounts,
    fixableCount,
    reviewMountId,
    isActivityShown,
    sessionId,
    shownQuestionIds,
    withRebase,
    worktreeStatuses,
  ]);
};

type SessionMoves = {
  readonly moves: ReadonlyArray<NextMove>;
  readonly settled: ReadonlyArray<SettledRow>;
};

export const useSessionMoves = ({ ...rest }: FromParams): SessionMoves => {
  const signals = useNextStepSignalsFrom(rest);
  const moves = useMemo(() => deriveNextSteps({ signals }), [signals]);
  const settled = useSettledMoves({ moves, signals });
  return { moves, settled };
};

export const useSessionSuggestionsFrom = ({ ...rest }: FromParams): ReadonlyArray<NextMove> => {
  const signals = useNextStepSignalsFrom(rest);
  return useMemo(() => deriveNextSteps({ signals }), [signals]);
};

export const useSessionSuggestions = ({ session, agents, ...rest }: Params) => {
  const storedAgents = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const effectiveAgents = agents ?? storedAgents;
  const attachedRuns = useAttachedWorkflowRuns({ session });
  const { active } = useMemo(
    () => splitWorkflowRuns({ attachedRuns, agents: effectiveAgents }),
    [attachedRuns, effectiveAgents],
  );
  const advanceByRunId = useWorkflowAdvanceStates({
    sessionId: session.id,
    workflows: active,
    agents: effectiveAgents,
  });
  return useSessionSuggestionsFrom({
    session,
    agents: effectiveAgents,
    attachedRuns,
    advanceByRunId,
    ...rest,
  });
};
