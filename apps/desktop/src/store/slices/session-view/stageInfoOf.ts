import { askedQuestionsOf } from '../open-questions/held/askedQuestionsOf';
import type { Agent, Session, SessionId, SessionStageInfo } from '@goodboy/types';
import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';
import type { AppState } from '../../types';
import { liveWorkOfSession } from '../../runtime/live-work/selectLiveWork';
import { liveThreadsOf } from '../resolve/liveThreads/liveThreadsOf';
import { resolveAttentionOf } from '../resolve/resolveAttention';
import type { AutoViewState } from '../auto-view/state';
import { failureStandingOf } from '@goodboy/core/attention';
import { attentionSinceOf } from './waits/attentionSinceOf';
import { attentionWaitsOf } from './waits/attentionWaitsOf';
import { deferredReasonsOf } from './deferredReasonsOf';
import { replacedDelegationsOf } from './settle/replacedDelegationsOf';
import { sessionSettleOf, type SessionSettle } from './settle/sessionSettleOf';
import { settleFactsOf } from './settle/settleFactsOf';
import { branchFactsOf, type BranchFacts } from './branchFactsOf';
import { deriveSessionStage } from './deriveSessionStage';
import { isPrReviewSession } from './isPrReviewSession';
import { sessionUnreadOf } from './sessionUnreadOf';
import { settledOutcomeOf } from './settledOutcomeOf';

export type StageInfoState = Pick<
  AppState,
  | 'sessions'
  | 'workspaces'
  | 'projects'
  | 'sessionBranches'
  | 'sessionWorktrees'
  | 'sessionProjectMounts'
  | 'sessionMounts'
  | 'sessionActiveMount'
  | 'sessionActiveProject'
  | 'mountGithub'
  | 'mountRequests'
  | 'prSeries'
  | 'sessionGithub'
  | 'sessionRequests'
  | 'sessionOpenQuestions'
  | 'sessionPhaseRuns'
  | 'selectedAgentId'
  | 'currentSessionId'
  | 'githubStatus'
  | 'workspaceIntegrations'
  | 'hostReachability'
  | 'agentTurnState'
> &
  Partial<
    Pick<
      AppState,
      | 'heldAnswers'
      | 'pendingOpenQuestionDeliveries'
      | 'sessionResolveThreads'
      | 'sessionResolveAttempts'
      | 'phaseTemplates'
      | 'sessionWorkflows'
      | 'agentKindOverride'
      | 'sessionSlackDrafts'
      | 'browserLends'
      | 'sessionDismissedNextSteps'
      | 'sessionArtifacts'
      | 'mountPrLinks'
    > &
      AutoViewState
  >;

const NO_AGENTS: ReadonlyArray<Agent> = [];

function countOpenQuestions(state: StageInfoState, sessionId: SessionId): number {
  return (
    askedQuestionsOf({ state, sessionId }).filter((question) => question.status === 'open').length +
    unsentAnswersCountOf({ state, sessionId })
  );
}

type UnsentParams = {
  readonly state: StageInfoState;
  readonly sessionId: SessionId;
};

const unsentAnswersCountOf = ({ state, sessionId }: UnsentParams): number =>
  state.pendingOpenQuestionDeliveries?.[sessionId]?.pairs.length ?? 0;

function sessionHasRunIn(state: StageInfoState, sessionId: SessionId): boolean {
  const runs = state.sessionPhaseRuns[sessionId];
  return runs === undefined || runs.length > 0;
}

export const stageInfoOf = (
  state: StageInfoState,
  session: Session,
  branch?: BranchFacts,
): SessionStageInfo => {
  const sessionId = session.id as SessionId;
  const unread = sessionUnreadOf({ state, sessionId });
  const isBranchless = isBranchlessSession({
    branch: state.sessionBranches[sessionId],
  });
  const { staged, request, work, requestFetch, outside } =
    branch ?? branchFactsOf({ state, sessionId });
  const live = liveWorkOfSession({ state, session });
  const threads = liveThreadsOf({
    state,
    sessionId,
    threads: state.sessionResolveThreads?.[sessionId] ?? [],
  });
  const attention = resolveAttentionOf({
    threads,
    attempts: threads.length === 0 ? [] : (state.sessionResolveAttempts?.[sessionId] ?? []),
  });
  const agents = state.sessionPhaseRuns[sessionId] ?? NO_AGENTS;
  let knownSettle: SessionSettle | null = null;
  const settleOf = (): SessionSettle => {
    knownSettle ??= sessionSettleOf({ state, sessionId });
    return knownSettle;
  };
  const standing = failureStandingOf({
    agents,
    delegations: replacedDelegationsOf({ views: state.autoTreeViews?.[sessionId] ?? [] }),
    settledAt: agents.some((agent) => agent.status === 'failed' || agent.status === 'stopped')
      ? settleOf().settledAt
      : null,
  });
  const waits = attentionWaitsOf({
    state,
    session,
    outside,
    settledAt: () => settleOf().settledAt,
  });
  const info = deriveSessionStage({
    session,
    pr: request.pr,
    requestLabel: request.requestLabel,
    remainingWork: work.remaining,
    remainingReason: work.reason,
    branchesWithoutRequest:
      staged === null ? Math.max(work.mountsWithoutRequest - 1, 0) : work.mountsWithoutRequest,
    ...(staged === null ? {} : { requests: staged.requests }),
    prFetchState: requestFetch.state,
    requestHost: requestFetch.host,
    hasUnread: unread !== null,
    openQuestionCount: countOpenQuestions(state, sessionId),
    fixNeedsYouCount: attention.needsYou,
    fixCouldntFixCount: attention.couldntFix,
    pushFailedCount: attention.pushFailed,
    noteNeedsYouCount: attention.notesNeedYou,
    noteCouldntFixCount: attention.notesCouldntFix,
    hasRunningAgent: live.isRunning,
    hasBlockedAgent: live.isBlocked,
    isPrReview: isPrReviewSession({ agents: state.sessionPhaseRuns[sessionId] ?? [] }),
    isBranchless,
    hasRun: sessionHasRunIn(state, sessionId),
    settledOutcome: settledOutcomeOf({
      agents: state.sessionPhaseRuns[sessionId] ?? [],
      artifacts: state.sessionArtifacts?.[sessionId] ?? [],
      isBranchless,
    }),
    ...waits,
    isFailureEnded: standing.isEnded,
    settle: () =>
      settleFactsOf({
        state,
        session,
        agents,
        settle: settleOf(),
        isRunLive: live.isRunning || live.isBlocked,
      }),
    deferredReasons: deferredReasonsOf({
      dismissed: request.pr === null ? undefined : state.sessionDismissedNextSteps?.[sessionId],
      pr: request.pr,
    }),
  });
  const unsentAnswerCount = unsentAnswersCountOf({ state, sessionId });
  return {
    ...info,
    ...(unsentAnswerCount > 0 && { unsentAnswerCount }),
    ...unread,
    ...(live.runningCount > 0 && { runningCount: live.runningCount }),
    attentionSince: attentionSinceOf({ state, session, outside, reason: info.attention }),
  };
};
