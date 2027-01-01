import { isLeadPushingOf } from '../../../store/slices/auto-view/isLeadPushingOf';
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { scribeKeyOf } from '../../../store/slices/scribe/scribeKeyOf';
import type {
  Agent,
  MountId,
  PlanId,
  Session,
  SessionEvent,
  SessionProjectMount,
} from '@goodboy/types';
import {
  EMPTY_ARRAY,
  useAgentKindOverrides,
  useAppStore,
  useSessionOpenQuestions,
  useSessionPlans,
} from '../../../store';
import { isStoppedByRestart } from '../../../store/slices/turn/isStoppedByRestart';
import { mountRequestOf } from '../../../store/slices/project-mounts/mountRowModel';
import {
  changedCount,
  distanceAhead,
  distanceBehind,
  isWorkingTreeClean,
} from '../../../shared/lib/gitStatus';
import { branchPushStateOf } from '../../../shared/lib/branchPushState';
import { useCheckChains } from '../hooks/useCheckChains';
import { useCleanupOffers } from '../hooks/useCleanupOffers';
import { useOpenRequests } from '../hooks/useOpenRequests';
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
import { isPlanHeldByAuto } from '../../auto/isPlanHeldByAuto';
import { plannerQuestionsOf } from '../../plans/plannerQuestions';
import { useWorktreeStatusSnapshot } from '../../session/hooks/useWorktreeStatuses';
import { useMountReads } from '../../../shared/hooks/useMountReads';
import type { RetryMountReadParams } from '../../../shared/lib/mountReadOf';
import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';
import { AGENT_KIND_META, classifyAgent } from '../../session/agent-kind';
import {
  type SuggestionAgent,
  type SuggestionCheckOutcome,
  type SuggestionFailedCheck,
} from '../deriveNextSteps';
import { latestRebaseRequests } from '../latestRebaseRequests';
import { rebaseRequestKey } from '../rebaseRequestKey';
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
import { useTrackerMoveCheck } from '../../../shared/hooks/useTrackerMoveCheck';
import { useSeriesStrips } from '../../../shared/hooks/useSeriesStrips';

type Params = {
  readonly session: Session;
  readonly agents?: ReadonlyArray<Agent>;
  readonly withRebase?: boolean;
  readonly shownQuestionIds?: ReadonlySet<string>;
};

type FromParams = Params & {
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

type RebaseTargetIdParams = {
  readonly mountId: string;
};

const NO_TARGETS: ReadonlyArray<{ readonly worktreePath: string; readonly baseBranch?: string }> =
  [];

const NO_FAILED_MOUNTS: ReadonlySet<MountId> = new Set();

const NO_READABLE_MOUNTS: ReadonlyArray<{
  readonly mountId: MountId;
  readonly worktreePath: string | null;
  readonly isReadable: boolean;
}> = [];

const rebaseTargetId = ({ mountId }: RebaseTargetIdParams): string => `mount:${mountId}`;

type SignalsRead = {
  readonly signals: NextStepSignals;
  readonly retryMountRead: (params: RetryMountReadParams) => void;
  readonly retryingMountIds: ReadonlySet<MountId>;
};

const useNextStepRead = ({
  session,
  agents,
  withRebase = true,
  shownQuestionIds = NO_SHOWN_QUESTIONS,
  isActivityShown = true,
}: FromParams): SignalsRead => {
  const sessionId = session.id;
  const storedAgents = useAppStore(
    (state) => state.sessionPhaseRuns[sessionId] ?? (EMPTY_ARRAY as ReadonlyArray<Agent>),
  );
  const effectiveAgents = agents ?? storedAgents;
  const plans = useSessionPlans(sessionId);
  const openQuestions = useSessionOpenQuestions(sessionId);
  const autoTreeViews = useAppStore((state) => state.autoTreeViews[sessionId] ?? EMPTY_ARRAY);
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
  const cleanupProposals = useCleanupOffers({ sessionId });
  const trackerMoves = useAppStore((state) => state.trackerMoves[sessionId] ?? NO_TRACKER_MOVES);
  useTrackerMoveCheck({ sessionId });
  const seriesStrips = useSeriesStrips({ sessionId });
  const { completedMountIds, rebaseMounts, settledBranches, settledMountIds } = useSettledMounts({
    sessionId,
    mounts,
  });
  const openRequestMountIds = useOpenRequests({ mounts: rebaseMounts });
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
  const { statuses: worktreeStatuses, pending: pendingWorktreePaths } = useWorktreeStatusSnapshot({
    targets,
  });
  const readableMounts = useMemo(
    () =>
      withRebase
        ? rebaseMounts.map((mount) => ({
            mountId: mount.mountId,
            worktreePath: mount.worktreePath,
            isReadable:
              mount.isAttached &&
              projectById(projects, mount.projectId)?.kind === 'repo' &&
              !isBranchlessSession({ branch: mount.branch }),
          }))
        : NO_READABLE_MOUNTS,
    [projects, rebaseMounts, withRebase],
  );
  const {
    unreadMountIds,
    failedMountIds,
    retryingMountIds,
    retry: retryMountRead,
  } = useMountReads({
    sessionId,
    mounts: readableMounts,
    targets,
    statuses: worktreeStatuses,
    pending: pendingWorktreePaths,
  });
  const { outcomes, dismissedFingerprints } = useNextStepOutcomes({ sessionId });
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

  const signals = useMemo((): NextStepSignals => {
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
    const proposedMountIds = new Set<string>(
      cleanupProposals.filter((offer) => !offer.isOutdated).map((offer) => offer.mountId),
    );
    const projectNameOf = ({ mount }: ProjectNameParams): string =>
      projectById(projects, mount.projectId)?.name ?? mount.mountName;
    return {
      sessionId,
      plans: plans.map((plan) => {
        return {
          id: plan.id,
          title: plan.title,
          status: plan.status,
          isHeldByAuto: isPlanHeldByAuto({ views: autoTreeViews, planId: plan.id }),
          creatorHasOpenQuestions:
            plannerQuestionsOf({ questions: openQuestions, plan }).length > 0,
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
              aheadOfBase: status == null ? null : distanceAhead({ distance: status.mainDistance }),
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
          stepId: agent.stepId ?? null,
          ...(agent.sourceKind !== undefined && { sourceKind: agent.sourceKind }),
          ordinal: agent.ordinal,
          ...(agent.mountId !== undefined && { mountId: agent.mountId }),
          pendingSignal: pendingAgentSignal({
            events: blockedTranscripts[agent.id] ?? EMPTY_ARRAY,
          }),
          isStoppedByRestart: isStoppedByRestart({
            agent,
            runs: effectiveAgents,
            views: autoTreeViews,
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
              push:
                status == null || isLeadPushingOf({ views: autoTreeViews, mountId: mount.mountId })
                  ? null
                  : branchPushStateOf({ status }),
              aheadOfBase: status == null ? null : distanceAhead({ distance: status.mainDistance }),
              isClean:
                status == null ? null : isWorkingTreeClean({ workingTree: status.workingTree }),
              pr: githubState?.pr ?? null,
              hasOpenPr: openRequestMountIds.includes(mount.mountId),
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
        isOutdated: proposal.isOutdated,
      })),
      trackerMoves,
      seriesStrips,
      isActivityShown,
      hasGoal: session.goal.trim() !== '',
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
      unreadMountIds,
      failedMountIds,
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
              return {
                mountId: mount.mountId,
                isRepo: projectById(projects, mount.projectId)?.kind === 'repo',
                isClean:
                  status == null ? null : isWorkingTreeClean({ workingTree: status.workingTree }),
                push: status == null ? null : branchPushStateOf({ status }),
                hasOpenPr: openRequestMountIds.includes(mount.mountId),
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
    agentKindOverride,
    autoTreeViews,
    inUseMountKey,
    goneMountKey,
    blockedTranscripts,
    checkChains,
    cleanupProposals,
    trackerMoves,
    seriesStrips,
    settledBranches,
    settledMountIds,
    unreadMountIds,
    failedMountIds,
    demotedKinds,
    effectiveAgents,
    events,
    github,
    scribeWork,
    mountGithubByMountId,
    openRequestMountIds,
    openQuestions,
    session.goal,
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
  return { signals, retryMountRead, retryingMountIds };
};

export const useNextStepSignalsFrom = ({ ...rest }: FromParams): NextStepSignals =>
  useNextStepRead(rest).signals;

export type SessionMoves = {
  readonly moves: ReadonlyArray<NextMove>;
  readonly settled: ReadonlyArray<SettledRow>;
  readonly isReading: boolean;
  readonly failedMountIds: ReadonlySet<MountId>;
  readonly retryingMountIds: ReadonlySet<MountId>;
  readonly retryMountRead: SignalsRead['retryMountRead'];
};

export const useSessionMoves = ({ ...rest }: FromParams): SessionMoves => {
  const { signals, retryMountRead, retryingMountIds } = useNextStepRead(rest);
  const moves = useMemo(() => deriveNextSteps({ signals }), [signals]);
  const settled = useSettledMoves({ moves, signals });
  return {
    moves,
    settled,
    isReading: (signals.unreadMountIds?.size ?? 0) > retryingMountIds.size,
    failedMountIds: signals.failedMountIds ?? NO_FAILED_MOUNTS,
    retryingMountIds,
    retryMountRead,
  };
};

export const useSessionSuggestionsFrom = ({ ...rest }: FromParams): ReadonlyArray<NextMove> => {
  const signals = useNextStepSignalsFrom(rest);
  return useMemo(() => deriveNextSteps({ signals }), [signals]);
};

export const useSessionSuggestions = ({ session, agents, ...rest }: Params) => {
  const storedAgents = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const effectiveAgents = agents ?? storedAgents;
  return useSessionSuggestionsFrom({ session, agents: effectiveAgents, ...rest });
};
