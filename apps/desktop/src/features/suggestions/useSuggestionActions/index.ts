import { NAMES } from '../../../shared/utils/names';
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ArtifactComment, ProviderId, Session, SessionProjectMount } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, agentPlace } from '../../../store';
import { isMountCompleted } from '../../../store/slices/project-mounts/mountRowModel';
import { startRebaseTarget } from '../startRebaseTarget';
import { REBASE_ALL_MIN_BRANCHES } from '../../history/behindBranchesOf';
import { distanceBehind, isWorkingTreeClean } from '../../../shared/lib/gitStatus';
import { readWorktreeStatusNow } from '../../../store/runtime/worktreeStatuses/cache';
import { usePlanRunToast } from '../../plans/usePlanRun';
import type { UnsentCommentsConfirm } from '../../plans/unsentCommentsConfirmOf';
import type { AgentKind } from '../../session/agent-kind';
import { isRebaseRunningOf } from '../../../store/slices/history/isRebaseRunningOf';
import { useMountGitWork } from '../../../store/hooks/useMountGitWork';
import { REBASE_FAILURE_TITLE, useRebaseBranch } from '../../session/hooks/useRebaseBranch';
import { useWorktreeStatuses } from '../../session/hooks/useWorktreeStatuses';
import { REVIEW_LAUNCH_LABEL } from '../../resolve/reviewLaunchCopy';
import { requestReview } from '../../review/reviewRequest';
import { useFixableThreadIds } from '../../resolve/useFixableThreadIds';
import { useMountProposalActions } from '../useMountProposalActions';
import { useOpenAgentQuestion } from '../../context/hooks/useOpenAgentQuestion';
import type { RebaseSuggestionTarget, SessionSuggestion, SuggestionStop } from '../types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { startTalkItThrough } from '../../auto/startTalkItThrough';
import { openConnection } from '../../connections/openConnection';
import { useShowToast } from '../../../shared/components/Toast/useShowToast';
import { archiveSessionAction } from './archiveSessionAction';
import { checkWorkLockOf } from '../../branch/checks/checkWorkLockOf';
import { fixChecksActions } from './fixChecksActions';
import { mergeSeriesAction } from './mergeSeriesAction';
import { openPrActions } from './openPrActions';
import { planReadyAction } from './planReadyAction';
import { pushActions } from './pushActions';
import { moveTrackerAction } from '../moveTrackerAction';
import { askAgentAction } from './askAgentAction';
import { openSessionTerminal } from '../../terminal/openSessionTerminal';
import { typedCommandOf } from '../../terminal/typedCommandOf';
import { closeWorktreeAction } from './closeWorktreeAction';
import { openStorageCleanup } from '../../storage/openStorageCleanup';
import { commandAction } from './commandAction';
import { typedCommandTrackerOf } from './typedCommandTrackerOf';
import { pushOverOriginAction } from './pushOverOriginAction';
import { rerunCheckAction } from './rerunCheckAction';
import { unmountFolderAction } from './unmountFolderAction';

const openProviderSignIn = ({ providerId }: { readonly providerId: ProviderId }) =>
  openConnection({ focus: { kind: 'provider', provider: providerId, action: 'login' } });

type Params = {
  readonly session: Session;
  readonly onSelectQuestions: () => void;
};

type SuggestionAction = {
  readonly label: string;
  readonly shortLabel?: string;
  readonly agentKind?: AgentKind;
  readonly isDisabled: boolean;
  readonly blockedReason?: string;
  readonly isBusy?: boolean;
  readonly failureTitle: string;
  readonly run: () => Promise<void>;
  readonly requiresConfirm?: boolean;
  readonly confirm?: UnsentCommentsConfirm;
  readonly shouldOpenPicker?: boolean;
};

export type SuggestionActions = {
  readonly primary: SuggestionAction | null;
  readonly second?: SuggestionAction;
  readonly onDismiss: (() => Promise<void>) | null;
  readonly stop?: SuggestionStop;
};

export type SuggestionActionResolver = (params: {
  readonly suggestion: SessionSuggestion;
}) => SuggestionActions;

const NO_COMMENTS: ReadonlyArray<ArtifactComment> = [];

const NO_ACTIONS: SuggestionActions = { primary: null, onDismiss: null };

type StartRebaseParams = {
  readonly target: RebaseSuggestionTarget;
};

export const useSuggestionActions = ({
  session,
  onSelectQuestions,
}: Params): SuggestionActionResolver => {
  const sessionId = session.id;
  const openAgentQuestion = useOpenAgentQuestion({ sessionId });
  const mounts = useAppStore(
    (state) =>
      state.sessionProjectMounts[sessionId] ?? (EMPTY_ARRAY as ReadonlyArray<SessionProjectMount>),
  );
  const projects = useAppStore((state) => state.projects);
  const completedMountIds = useAppStore(
    useShallow((state) =>
      mounts.flatMap((mount) =>
        isMountCompleted({ state, mountId: mount.mountId }) ? [mount.mountId] : [],
      ),
    ),
  );
  const spawnAgent = useAppStore((state) => state.spawnAgent);
  const resumeStoppedAgents = useAppStore((state) => state.resumeStoppedAgents);
  const continueStoppedAgent = useAppStore((state) => state.continueStoppedAgent);
  const navigate = useAppStore((state) => state.navigate);
  const proposalActions = useMountProposalActions({ sessionId });
  const runPlan = useAppStore((state) => state.runPlan);
  const pushBranch = useAppStore((state) => state.pushBranch);
  const checkBranchOrigin = useAppStore((state) => state.checkBranchOrigin);
  const requestScribe = useAppStore((state) => state.requestScribe);
  const openScribePullRequest = useAppStore((state) => state.openScribePullRequest);
  const stopScribe = useAppStore((state) => state.stopScribe);
  const openRewriteHistory = useAppStore((state) => state.openRewriteHistory);
  const runDiscoveredScript = useAppStore((state) => state.runDiscoveredScript);
  const recordTerminalScriptRun = useAppStore((state) => state.recordTerminalScriptRun);
  const unmountMount = useAppStore((state) => state.unmountMount);
  const attachMount = useAppStore((state) => state.attachMount);
  const undoable = useAppStore((state) => state.undoable);
  const sendAgentMessage = useAppStore((state) => state.sendAgentMessage);
  const mergeSeriesInOrder = useAppStore((state) => state.mergeSeriesInOrder);
  const moveTrackerItem = useAppStore((state) => state.moveTrackerItem);
  const undoTrackerMove = useAppStore((state) => state.undoTrackerMove);
  const reportError = useAppStore((state) => state.reportError);
  const bulkArchiveTask = useAppStore((state) => state.bulkArchiveTask);
  const bulkUnarchiveTask = useAppStore((state) => state.bulkUnarchiveTask);
  const showToast = useShowToast();
  const announcePlanRun = usePlanRunToast();
  const sessionComments = useAppStore((state) => state.artifactComments[sessionId]) ?? NO_COMMENTS;

  const rebaseMounts = useMemo(
    () => mounts.filter((mount) => !completedMountIds.includes(mount.mountId)),
    [completedMountIds, mounts],
  );

  const targets = useMemo(
    () =>
      rebaseMounts.map((mount) => ({
        worktreePath: mount.worktreePath,
        baseBranch: projectById(projects, mount.projectId)?.baseBranch ?? undefined,
      })),
    [projects, rebaseMounts],
  );
  const statuses = useWorktreeStatuses({ targets });
  const behind = useMemo(() => {
    for (const mount of rebaseMounts) {
      const status = statuses.get(mount.worktreePath) ?? null;
      const distance = status == null ? null : distanceBehind({ distance: status.mainDistance });
      if (distance != null && distance > 0) {
        return { status, mountId: mount.mountId };
      }
    }
    return null;
  }, [rebaseMounts, statuses]);
  const runningMountId = useAppStore(
    (state) =>
      rebaseMounts.find((mount) =>
        isRebaseRunningOf({ run: state.historyRuns[mount.mountId] ?? null }),
      )?.mountId ?? null,
  );
  const rebase = useRebaseBranch({
    sessionId,
    mountId: runningMountId ?? behind?.mountId ?? null,
    status: behind?.status ?? null,
  });
  const rebaseWork = useMountGitWork({ sessionId, mountId: runningMountId });
  const rebaseBranch = useAppStore((state) => state.rebaseBranch);

  const isRebaseAllRunning = useAppStore(
    (state) => state.rebaseAllRuns[sessionId]?.phase === 'running',
  );

  const threadIds = useFixableThreadIds({ sessionId });
  const checkLocks = useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        mounts.map((mount) => [
          mount.mountId,
          checkWorkLockOf({ state, sessionId, mountId: mount.mountId }),
        ]),
      ),
    ),
  );

  const openFixPanel = async (): Promise<void> => {
    if (threadIds.length === 0) {
      return;
    }
    requestReview({
      getState: useAppStore.getState,
      sessionId,
      request: { kind: 'fix', threadIds },
    });
  };

  const startRebase = async ({ target }: StartRebaseParams): Promise<void> => {
    if (target.dirtyCount !== 0 || target.conflictCount !== undefined) {
      startRebaseTarget({ openRewriteHistory, sessionId, target });
      return;
    }
    const fresh = await readWorktreeStatusNow({
      worktreePath: target.worktreePath,
      baseBranch: target.baseBranch,
    });
    if (fresh == null || !isWorkingTreeClean({ workingTree: fresh.workingTree })) {
      startRebaseTarget({ openRewriteHistory, sessionId, target });
      return;
    }
    await rebaseBranch({ sessionId, mountId: target.mountId });
  };

  const proposalTarget = ({
    suggestion,
  }: {
    readonly suggestion: Extract<SessionSuggestion, { readonly kind: 'mount-project' }>;
  }) => ({
    projectId: suggestion.payload.projectId,
    projectName: suggestion.payload.projectName,
    reason: suggestion.payload.reason,
  });

  return ({ suggestion }) => {
    if (suggestion.kind === 'resolve-threads') {
      return {
        primary: {
          label: REVIEW_LAUNCH_LABEL.fix,
          isDisabled: false,
          failureTitle: "The fix panel didn't open",
          run: openFixPanel,
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'rebase-project') {
      const firstTarget = suggestion.payload.targets[0] ?? null;
      if (suggestion.payload.targets.length >= REBASE_ALL_MIN_BRANCHES) {
        return {
          primary: {
            label: isRebaseAllRunning ? 'Rebasing' : 'Choose branches to rebase',
            shortLabel: isRebaseAllRunning ? 'Rebasing' : 'Rebase',
            isDisabled: isRebaseAllRunning,
            isBusy: isRebaseAllRunning,
            failureTitle: REBASE_FAILURE_TITLE,
            shouldOpenPicker: true,
            run: async () => undefined,
          },
          onDismiss: null,
        };
      }
      const isInPlace =
        firstTarget != null &&
        firstTarget.dirtyCount === 0 &&
        firstTarget.conflictCount === undefined;
      const busyWord = rebaseWork?.label ?? 'Rebasing';
      return {
        primary: {
          label: rebase.isRunning ? busyWord : isInPlace ? 'Rebase' : 'Open rebase',
          shortLabel: rebase.isRunning ? busyWord : 'Rebase',
          isDisabled: firstTarget == null || rebase.isRunning,
          isBusy: rebase.isRunning,
          failureTitle: REBASE_FAILURE_TITLE,
          run: async () => {
            if (firstTarget == null) {
              return;
            }
            await startRebase({ target: firstTarget });
          },
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'plan-ready') {
      return {
        primary: planReadyAction({
          sessionId,
          planId: suggestion.payload.planId,
          comments: sessionComments,
          readComments: () => useAppStore.getState().artifactComments[sessionId] ?? NO_COMMENTS,
          runPlan,
          announcePlanRun,
          showToast,
        }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'answer-questions') {
      const { firstQuestion } = suggestion.payload;
      return {
        primary: {
          label: 'Answer',
          isDisabled: false,
          failureTitle: "Couldn't open the questions",
          run: async () => {
            if (firstQuestion != null) {
              openAgentQuestion({ question: firstQuestion });
              return;
            }
            onSelectQuestions();
          },
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'mount-project') {
      return {
        primary: {
          label: NAMES.mount,
          shortLabel: NAMES.mount,
          isDisabled: false,
          failureTitle: "Couldn't mount the project",
          run: () => proposalActions.mount(proposalTarget({ suggestion })),
        },
        onDismiss: async () => proposalActions.dismiss(proposalTarget({ suggestion })),
      };
    }
    if (suggestion.kind === 'approve-tool') {
      return {
        primary: {
          label: 'Review',
          isDisabled: false,
          failureTitle: "Couldn't open the agent",
          run: async () =>
            navigate({ to: agentPlace({ sessionId, agentId: suggestion.payload.agentId }) }),
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'sign-in') {
      return {
        primary: {
          label: 'Sign in',
          isDisabled: false,
          failureTitle: "Couldn't open the sign-in",
          run: async () => {
            openProviderSignIn({ providerId: suggestion.payload.providerId });
          },
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'resume-agents') {
      return {
        primary: {
          label: suggestion.payload.agentIds.length === 1 ? NAMES.continue : NAMES.continueAll,
          shortLabel: NAMES.continue,
          isDisabled: false,
          failureTitle: "Couldn't continue the stopped agents",
          run: async () => {
            await resumeStoppedAgents({ sessionId });
          },
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'retry-agent') {
      return {
        primary: {
          label: 'Retry',
          agentKind: suggestion.payload.agentKind,
          isDisabled: false,
          failureTitle: "Couldn't retry",
          run: async () => {
            await continueStoppedAgent({ sessionId, agentId: suggestion.payload.agentId });
          },
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'check-changes') {
      return {
        primary: {
          label: 'Discuss with the Lead',
          shortLabel: 'Discuss',
          agentKind: 'auto',
          isDisabled: false,
          failureTitle: "Couldn't open the Lead",
          run: async () => {
            startTalkItThrough({
              sessionId,
              title: suggestion.title,
              detail: suggestion.detail ?? null,
            });
          },
        },
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'fix-checks') {
      return fixChecksActions({
        sessionId,
        payload: suggestion.payload,
        lock: checkLocks[suggestion.payload.mountId] ?? null,
      });
    }
    if (suggestion.kind === 'push-branch' && suggestion.payload.state === 'diverged') {
      const reviewHistory = {
        label: 'Review history',
        shortLabel: 'Review',
        isDisabled: false,
        failureTitle: "Couldn't open the history",
        run: async () => openRewriteHistory(sessionId, suggestion.payload.worktreePath),
      };
      if (suggestion.payload.ahead === 0) {
        return { primary: reviewHistory, onDismiss: null };
      }
      return {
        primary: pushOverOriginAction({
          sessionId,
          mountId: suggestion.payload.mountId,
          branch: suggestion.payload.branch,
          worktreePath: suggestion.payload.worktreePath,
          ahead: suggestion.payload.ahead,
          behind: suggestion.payload.behind,
          pushBranch,
          checkBranchOrigin,
        }),
        second: reviewHistory,
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'push-branch') {
      return pushActions({ sessionId, mountId: suggestion.payload.mountId, pushBranch });
    }
    if (suggestion.kind === 'open-pr') {
      return openPrActions({
        sessionId,
        mountId: suggestion.payload.mountId,
        scribe: suggestion.payload.scribe ?? null,
        requestScribe,
        openScribePullRequest,
        stopScribe,
      });
    }
    if (suggestion.kind === 'merge-series') {
      const { seriesId, name } = suggestion.payload;
      return {
        primary: mergeSeriesAction({ sessionId, seriesId, name, mergeSeriesInOrder, showToast }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'move-tracker-item') {
      const { move } = suggestion.payload;
      return {
        primary: moveTrackerAction({
          sessionId,
          move,
          moveTrackerItem,
          undoTrackerMove,
          reportError,
          showToast,
        }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'close-worktree') {
      return { primary: closeWorktreeAction({ open: openStorageCleanup }), onDismiss: null };
    }
    if (suggestion.kind === 'archive-session') {
      return {
        primary: archiveSessionAction({ session, bulkArchiveTask, bulkUnarchiveTask, showToast }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'rerun-check') {
      const mount = mounts.find((candidate) => candidate.mountId === suggestion.payload.mountId);
      return {
        primary: rerunCheckAction({
          payload: suggestion.payload,
          workspaceId: session.workspaceId,
          projectId: mount?.projectId ?? null,
          checks:
            useAppStore.getState().mountGithub[suggestion.payload.mountId]?.detail?.checks ?? [],
        }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'run-failing-test' || suggestion.kind === 'next-script') {
      const isTest = suggestion.kind === 'run-failing-test';
      const name = isTest ? suggestion.payload.testName : suggestion.payload.scriptName;
      return {
        primary: commandAction({
          sessionId,
          mountId: suggestion.payload.mountId,
          name,
          command: suggestion.payload.command,
          failureTitle: isTest ? "Couldn't open the terminal" : `Couldn't run ${name}`,
          openTerminal: ({ cwd, prefill }) =>
            openSessionTerminal({
              state: useAppStore.getState(),
              sessionId,
              cwd,
              prefill: typedCommandOf({ text: prefill }),
            }),
          trackTyped: typedCommandTrackerOf({ record: recordTerminalScriptRun, reportError }),
          runScript: runDiscoveredScript,
        }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'unmount-folder') {
      return {
        primary: unmountFolderAction({
          sessionId,
          mountId: suggestion.payload.mountId,
          projectName: suggestion.payload.projectName,
          unmountMount,
          attachMount,
          undoable,
        }),
        onDismiss: null,
      };
    }
    if (suggestion.kind === 'ask-agent') {
      return {
        primary: askAgentAction({
          sessionId,
          agentId: suggestion.payload.agentId,
          agentLabel: suggestion.payload.agentLabel,
          sendAgentMessage,
        }),
        onDismiss: null,
      };
    }
    return NO_ACTIONS;
  };
};
