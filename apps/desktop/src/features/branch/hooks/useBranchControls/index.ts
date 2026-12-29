import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  MountId,
  ProjectId,
  PullRequestHost,
  PullRequestState,
  SessionId,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { branchPushFactsOf } from '../../../../shared/lib/branchPushState';
import { mainBehindOf } from '../../../../shared/lib/gitStatus';
import { pullRequestKindOf } from '../../../../shared/utils/pullRequestKind';
import { selectMountForPath } from '../../../../store/slices/project-mounts/selectors';
import { isMountRequestMerged } from '../../../../store/slices/project-mounts/mountRowModel';
import type { OnlineCommit } from '../../../../store/runtime/worktreeStatuses/onlyOnline';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import {
  DIFF_CHANGE_BASE_EVENT,
  DIFF_REBASE_ONTO_EVENT,
  diffEventName,
} from '../../../actions/kinds/diff';
import type { PullRequestFacts } from '../../../actions/kinds/pullRequestFacts';
import type {
  DiffActionTarget,
  PullRequestActionTarget,
  SessionActionTarget,
} from '../../../actions/types';
import { useActionControls, type ActionControls } from '../../../actions/useActionControls';
import { requestReview } from '../../../review/reviewRequest';
import { useRebasePrediction } from '../../../history/useRebasePrediction';
import { useMountGitWork } from '../../../../store/hooks/useMountGitWork';
import type { MountGitWork } from '../../../history/mountGitWorkOf';
import { useRebaseBranch } from '../../../session/hooks/useRebaseBranch';
import { useMountRemoteHostKind } from '../../../worktree/useMountRemoteHostKind';
import type { SessionDiff } from '../../../diff/hooks/useSessionDiff';
import {
  BRANCH_STEP_ID,
  branchActionsOf,
  isReviewPushLeading,
  type BranchPrimary,
  type BranchNextStep,
  type BranchReviewCounts,
  type BranchStepVerbs,
} from '../../branchPrimary';
import {
  NO_COMMENT_FACTS,
  type BranchDueStep,
  type BranchStep,
  type BranchStepComments,
} from '../../branchStepOf';
import { branchPlace } from '../../../../store/slices/navigation/place';
import { folderWaitLineOf } from '../../../../store/slices/folder-writes/folderWaitLineOf';
import { folderWriterAtOf } from '../../folderWriterAtOf';
import { uncommittedCountOf } from '../../uncommittedCountOf';
import { hasRemovedMergedMountOf } from '../../hasRemovedMergedMountOf';
import type { PullRequestPresentationState } from '../../../../shared/utils/pullRequestPresentation';
import { openFixComments } from '../../../../store/slices/resolve/openFixComments';
import { isReportedError } from '../../../../store/slices/notifications/reportedError';
import { fixFolderWaitOf } from '../../../resolve/fixFolderWaitOf';
import { fixCommentsAgentName } from '../../../resolve/fixCommentsAgentName';
import { openReviewComment } from '../../../resolve/openReviewComment';
import { REVIEW_BULK_LABEL, bulkAcceptFailureLine } from '../../../resolve/reviewBulkCopy';
import { startFixes } from '../../../resolve/startFixes';
import { useOnlyOnline } from '../useOnlyOnline';
import { useBranchCheckStep, type BranchCheckWork } from '../useBranchCheckStep';

type Params = {
  readonly sessionId: SessionId;
  readonly worktreePath: string | null;
  readonly pr: PullRequestState | null;
  readonly diff: SessionDiff;
  readonly review: BranchReviewCounts;
  readonly remoteHost?: PullRequestHost;
  readonly nextStep?: BranchNextStep;
  readonly comments?: BranchStepComments;
  readonly facts?: Pick<PullRequestFacts, 'checks' | 'hasConflicts'>;
  readonly hasOpenRebaseStop?: boolean;
  readonly mergeLabel?: string;
};

const NO_FACTS: Pick<PullRequestFacts, 'checks' | 'hasConflicts'> = {
  checks: 'none',
  hasConflicts: false,
};

const SAID_ON_PAGE: ReadonlySet<string> = new Set([
  'pullRequest.mergeWhenGreen',
  'diff.removeWorktree',
]);

const NO_PATHS: ReadonlyArray<string> = [];

const NO_ONLINE: ReadonlyArray<OnlineCommit> = [];

const NO_COMMENTS: BranchStepComments = {
  facts: NO_COMMENT_FACTS,
  readyThreadIds: [],
  fixableThreadIds: [],
  runSuggestedThreadIds: [],
};

type ApplyParams = {
  readonly threadIds: ReadonlyArray<string>;
};

type RunStepParams = {
  readonly actionId: string;
};

export type BranchControls = {
  readonly diffControls: ActionControls;
  readonly pullRequestControls: ActionControls;
  readonly sessionControls: ActionControls;
  readonly steps: ReadonlyArray<BranchDueStep>;
  readonly step: BranchStep;
  readonly checkWork: BranchCheckWork;
  readonly isAwaitingRun: boolean;
  readonly conflictFiles: number;
  readonly conflictPaths: ReadonlyArray<string>;
  readonly isFitting: boolean;
  readonly byStep: BranchStepVerbs;
  readonly onlineCommits: ReadonlyArray<OnlineCommit>;
  readonly uncommitted: number;
  readonly isCommitting: boolean;
  readonly primary: BranchPrimary | null;
  readonly secondary: BranchPrimary | null;
  readonly press: (action: BranchPrimary) => void;
  readonly pushFromMenu: () => void;
  readonly chooseComments: (() => void) | null;
  readonly fixError: string | null;
  readonly controlsOf: (action: BranchPrimary) => ActionControls | null;
  readonly hasOpenRebaseStop: boolean;
  readonly rebaseWork: MountGitWork | null;
  readonly isChangingBase: boolean;
  readonly closeChangingBase: () => void;
  readonly isChoosingRebaseBase: boolean;
  readonly closeChoosingRebaseBase: () => void;
  readonly mountId: MountId | null;
  readonly mountRepoRoot: string | null;
  readonly projectId: ProjectId | null;
  readonly projectRoot: string;
  readonly projectBaseBranch: string | null;
};

export const useBranchControls = ({
  sessionId,
  worktreePath,
  pr,
  diff,
  review,
  remoteHost,
  nextStep = null,
  comments = NO_COMMENTS,
  facts = NO_FACTS,
  hasOpenRebaseStop = false,
  mergeLabel = 'Merge',
}: Params): BranchControls => {
  const state: PullRequestPresentationState =
    pr === null ? 'none' : pullRequestKindOf({ state: pr.state, isDraft: pr.isDraft });
  const mountId = useAppStore((s) =>
    worktreePath === null
      ? null
      : (selectMountForPath({ state: s, sessionId, path: worktreePath })?.mountId ?? null),
  );
  const mountRepoRoot = useAppStore((s) =>
    worktreePath === null
      ? null
      : (selectMountForPath({ state: s, sessionId, path: worktreePath })?.repoRoot ?? null),
  );
  const baseBranch = useAppStore((s) =>
    worktreePath === null
      ? null
      : (selectMountForPath({ state: s, sessionId, path: worktreePath })?.baseBranch ?? null),
  );
  const projectId = useAppStore((s) =>
    worktreePath === null
      ? null
      : (selectMountForPath({ state: s, sessionId, path: worktreePath })?.projectId ?? null),
  );
  const isRequestMerged = useAppStore((s) =>
    mountId === null ? false : isMountRequestMerged({ state: s, mountId }),
  );
  const rebase = useRebaseBranch({ sessionId, mountId, status: diff.status });
  const rebaseWork = useMountGitWork({ sessionId, mountId });
  const remoteKind = useMountRemoteHostKind({ sessionId, repoRoot: mountRepoRoot });
  const behind = mainBehindOf({ status: diff.status, isDone: isRequestMerged });
  const canRebase = rebase.canRebase && mountId !== null && behind !== null && behind > 0;
  const prediction = useRebasePrediction({
    worktreePath: worktreePath ?? '',
    baseBranch,
    head: diff.status?.head ?? null,
    isEnabled: worktreePath !== null && canRebase && !rebase.isRunning,
  });
  const conflictCount = prediction?.conflictFiles.length ?? 0;
  const workspaceId = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const onlyOnline = useOnlyOnline({
    ...{ mountId, worktreePath, workspaceId, projectId },
    status: diff.status,
  });

  const diffTarget = useMemo<DiffActionTarget | null>(
    () =>
      worktreePath === null
        ? null
        : {
            kind: 'diff',
            sessionId,
            worktreePath,
            status: diff.status,
            remoteKind,
            patch: diff.patch,
            rebaseConflicts: conflictCount,
            hasHostConflict: facts.hasConflicts,
            onlyOnline,
          },
    [
      conflictCount,
      facts.hasConflicts,
      onlyOnline,
      diff.patch,
      diff.status,
      remoteKind,
      sessionId,
      worktreePath,
    ],
  );
  const pullRequestTarget = useMemo<PullRequestActionTarget>(
    () => ({
      kind: 'pullRequest',
      sessionId,
      mountId,
      prNumber: pr?.number ?? null,
      unpushed: branchPushFactsOf({ status: diff.status }).toPush,
      ...(remoteHost === undefined ? {} : { host: remoteHost }),
    }),
    [diff.status, mountId, pr?.number, remoteHost, sessionId],
  );
  const isWorktreeGone = useAppStore(
    (s) => worktreePath === null && hasRemovedMergedMountOf({ state: s, sessionId }),
  );
  const sessionTarget = useMemo<SessionActionTarget | null>(
    () => (isWorktreeGone ? { kind: 'session', sessionId } : null),
    [isWorktreeGone, sessionId],
  );
  const scopeKey = `${sessionId}:${worktreePath ?? ''}`;
  const diffControls = useActionControls({ target: diffTarget, scopeKey });
  const pullRequestControls = useActionControls({ target: pullRequestTarget, scopeKey });
  const sessionControls = useActionControls({ target: sessionTarget, scopeKey });

  const [isChangingBase, setIsChangingBase] = useState(false);
  useEffect(() => {
    const name = diffEventName({ name: DIFF_CHANGE_BASE_EVENT, sessionId });
    const onChange = () => setIsChangingBase(true);
    window.addEventListener(name, onChange);
    return () => window.removeEventListener(name, onChange);
  }, [sessionId]);
  const closeChangingBase = useCallback(() => setIsChangingBase(false), []);
  const [isChoosingRebaseBase, setIsChoosingRebaseBase] = useState(false);
  useEffect(() => {
    const name = diffEventName({ name: DIFF_REBASE_ONTO_EVENT, sessionId });
    const onChoose = () => setIsChoosingRebaseBase(true);
    window.addEventListener(name, onChoose);
    return () => window.removeEventListener(name, onChoose);
  }, [sessionId]);
  const closeChoosingRebaseBase = useCallback(() => setIsChoosingRebaseBase(false), []);

  const projectRoot = useAppStore((s) => projectById(s.projects, projectId)?.rootPath ?? '');
  const projectBaseBranch = useAppStore(
    (s) => projectById(s.projects, projectId)?.baseBranch ?? null,
  );

  const checkStep = useBranchCheckStep({
    sessionId,
    mountId,
    prNumber: pr?.number ?? null,
    isFailing: facts.checks === 'failing',
  });
  const navigate = useAppStore((s) => s.navigate);
  const openDrawer = useAppStore((s) => s.openDrawer);
  const openCommentRunStart = useAppStore((s) => s.openCommentRunStart);
  const acceptReviewComments = useAppStore((s) => s.acceptReviewComments);
  const clearReviewSelection = useAppStore((s) => s.clearReviewSelection);
  const reportError = useAppStore((s) => s.reportError);
  const [busyStepId, setBusyStepId] = useState<string | null>(null);
  const [fixError, setFixError] = useState<string | null>(null);
  const chooseComments = useCallback(
    () => openFixComments({ openDrawer, sessionId, mountId, threadIds: comments.fixableThreadIds }),
    [comments.fixableThreadIds, mountId, openDrawer, sessionId],
  );

  const openCommitPanel = useAppStore((s) => s.openCommitPanel);
  const isCommitting = useAppStore((s) => mountId !== null && s.commitPanelMountId === mountId);
  const setPullRequestMode = useAppStore((s) => s.setPullRequestMode);
  const folderWait = useAppStore((s) => {
    const writer =
      worktreePath === null
        ? null
        : folderWriterAtOf({ state: s, sessionId, mountId, worktreePath });
    return writer === null ? null : folderWaitLineOf({ writer });
  });
  const fixWait = useAppStore((s) =>
    fixFolderWaitOf({ state: s, sessionId, threadIds: comments.readyThreadIds }),
  );
  const uncommitted = uncommittedCountOf({
    status: diff.status,
    isFolderBusy: folderWait !== null,
  });

  const actions = useMemo(
    () =>
      branchActionsOf({
        diff: diffControls.actions,
        pullRequest: pullRequestControls.actions,
        session: sessionControls.actions,
        review,
        comments: comments.facts,
        checks: checkStep.facts,
        checkNote: checkStep.note,
        hasPullRequest: pr !== null && !isRequestMerged,
        state,
        nextStep: nextStep === 'openRequest' && conflictCount > 0 ? 'resolve' : nextStep,
        hasConflicts: facts.hasConflicts,
        hasOpenRebaseStop,
        mergeLabel,
        uncommitted,
        fixWait,
        folderWait,
      }),
    [
      checkStep.facts,
      checkStep.note,
      comments.facts,
      conflictCount,
      diffControls.actions,
      facts.hasConflicts,
      fixWait,
      folderWait,
      hasOpenRebaseStop,
      isRequestMerged,
      mergeLabel,
      nextStep,
      pr,
      pullRequestControls.actions,
      review,
      sessionControls.actions,
      state,
      uncommitted,
    ],
  );
  const primary =
    actions.primary !== null && actions.primary.actionId === busyStepId
      ? { ...actions.primary, isBusy: true }
      : actions.primary;
  const { secondary, step, steps } = actions;

  const controlsOf = useCallback(
    (action: BranchPrimary): ActionControls | null => {
      switch (action.source) {
        case 'review':
        case 'step':
          return null;
        case 'diff':
          return diffControls;
        case 'session':
          return sessionControls;
        case 'pullRequest':
          return pullRequestControls;
        default: {
          const unexpected: never = action.source;
          return unexpected;
        }
      }
    },
    [diffControls, pullRequestControls, sessionControls],
  );

  const applyFixes = useCallback(
    async ({ threadIds }: ApplyParams): Promise<void> => {
      try {
        const result = await acceptReviewComments({ sessionId, threadIds });
        clearReviewSelection({ sessionId });
        const [first] = result.failures;
        if (first !== undefined) {
          void reportError({
            recovery: CHECK_STATE,
            title: REVIEW_BULK_LABEL.acceptFailed,
            error: new Error(
              bulkAcceptFailureLine({ count: result.failures.length, message: first.message }),
            ),
            sessionId,
          });
        }
      } catch (error: unknown) {
        if (!isReportedError(error)) {
          void reportError({
            recovery: CHECK_STATE,
            title: REVIEW_BULK_LABEL.acceptFailed,
            error,
            sessionId,
          });
        }
      }
    },
    [acceptReviewComments, clearReviewSelection, reportError, sessionId],
  );

  const runStep = useCallback(
    async ({ actionId }: RunStepParams): Promise<void> => {
      if (actionId === BRANCH_STEP_ID.answer) {
        const threadId = comments.facts.questionThreadId;
        if (threadId !== null) {
          openReviewComment({ navigate, sessionId, threadId, mountPath: worktreePath });
        }
        return;
      }
      if (actionId === BRANCH_STEP_ID.fixComments) {
        setFixError(null);
        try {
          await startFixes({
            ...{ getState: useAppStore.getState, sessionId, mountId },
            threadIds: comments.fixableThreadIds,
            name: fixCommentsAgentName({ count: comments.fixableThreadIds.length }),
          });
        } catch (error: unknown) {
          setFixError(formatError(error));
        }
        return;
      }
      if (actionId === BRANCH_STEP_ID.commit) {
        if (mountId !== null) {
          setPullRequestMode({ sessionId, mode: 'overview' });
          openCommitPanel({ mountId });
          navigate({
            to: branchPlace({ sessionId, mountPath: worktreePath, tab: 'files' }),
            mode: 'replace',
          });
        }
        return;
      }
      if (actionId === BRANCH_STEP_ID.suggestRun) {
        const [threadId] = comments.runSuggestedThreadIds;
        if (threadId !== undefined) {
          openReviewComment({ navigate, sessionId, threadId, mountPath: worktreePath });
          openCommentRunStart({ sessionId, threadId });
        }
        return;
      }
      if (actionId === BRANCH_STEP_ID.apply) {
        await applyFixes({ threadIds: comments.readyThreadIds });
        return;
      }
      await checkStep.run();
    },
    [
      applyFixes,
      checkStep,
      comments.facts.questionThreadId,
      comments.fixableThreadIds,
      comments.readyThreadIds,
      comments.runSuggestedThreadIds,
      mountId,
      navigate,
      openCommentRunStart,
      openCommitPanel,
      sessionId,
      setPullRequestMode,
      worktreePath,
    ],
  );

  const press = useCallback(
    (action: BranchPrimary) => {
      if (action.blockedReason !== null) {
        return;
      }
      if (action.source === 'step') {
        if (busyStepId !== null) {
          return;
        }
        setBusyStepId(action.actionId);
        void runStep({ actionId: action.actionId }).finally(() => setBusyStepId(null));
        return;
      }
      if (action.source === 'review') {
        requestReview({
          getState: useAppStore.getState,
          sessionId,
          request: { kind: 'push' },
        });
        return;
      }
      controlsOf(action)?.trigger({
        actionId: action.actionId,
        isSaidOnPage: SAID_ON_PAGE.has(action.actionId),
      });
    },
    [busyStepId, controlsOf, runStep, sessionId],
  );

  const hasPullRequest = pr !== null && !isRequestMerged;
  const pushFromMenu = useCallback(() => {
    if (isReviewPushLeading({ review, hasPullRequest, state })) {
      requestReview({
        getState: useAppStore.getState,
        sessionId,
        request: { kind: 'push' },
      });
      return;
    }
    diffControls.trigger({ actionId: 'diff.push' });
  }, [diffControls, hasPullRequest, review, sessionId, state]);

  return {
    diffControls,
    pullRequestControls,
    sessionControls,
    steps,
    step,
    checkWork: checkStep.work,
    isAwaitingRun: checkStep.facts.isAwaitingRun,
    conflictFiles: conflictCount,
    conflictPaths: prediction?.conflictFiles ?? NO_PATHS,
    isFitting: behind === 0 || prediction?.isClean === true,
    byStep: actions.byStep,
    onlineCommits: onlyOnline ?? NO_ONLINE,
    primary,
    secondary,
    press,
    pushFromMenu,
    chooseComments: comments.fixableThreadIds.length === 0 ? null : chooseComments,
    fixError,
    uncommitted,
    isCommitting,
    controlsOf,
    hasOpenRebaseStop,
    rebaseWork,
    isChangingBase,
    closeChangingBase,
    isChoosingRebaseBase,
    closeChoosingRebaseBase,
    mountId,
    mountRepoRoot,
    projectId,
    projectRoot,
    projectBaseBranch,
  };
};
