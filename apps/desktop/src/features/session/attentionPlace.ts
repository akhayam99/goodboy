import type {
  Agent,
  MountId,
  ResolveAttempt,
  ResolveThread,
  OpenQuestion,
  Session,
  SessionAttentionReason,
  SessionId,
} from '@goodboy/types';
import { agentPlace, branchPlace, sessionPlace } from '../../store';
import type { NotificationPlaceReason } from './notificationPlaceReason';
import { branchLandingTabOf } from '../branch/branchLandingTab';
import { isTurnStatePermissionBlocked } from './agent-lifecycle';
import type { PlaceRequest } from '../../store/slices/navigation/types';
import { agentHasUnread } from '../../store/slices/agents/agentHasUnread';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import {
  liveThreadsOf,
  type LiveThreadsState,
} from '../../store/slices/resolve/liveThreads/liveThreadsOf';
import { resolveAttentionOf } from '../../store/slices/resolve/resolveAttention';
import { autoFailedRootsOf } from '../../store/slices/session-view/autoRoots/autoFailedRootsOf';
import { autoLimitRootsOf } from '../../store/slices/session-view/autoRoots/autoLimitRootsOf';
import {
  autoWaitRootsOf,
  type AutoWaitState,
} from '../../store/slices/session-view/autoRoots/autoWaitRootsOf';
import { heldFirstRootsOf } from '../../store/slices/session-view/autoRoots/heldFirstRootsOf';
import { questionOwnPlace } from './questionOwnPlace';
import { askedQuestionsOf } from '../../store/slices/open-questions/held/askedQuestionsOf';
import { waitingQuestionsOf } from './waitingQuestionsOf';
import { attentionThreadMountIdOf, type AttentionThreadState } from './attentionThreadMountIdOf';

type State = AutoWaitState &
  AttentionThreadState & {
    readonly sessions: ReadonlyArray<Session>;
    readonly sessionPhaseRuns: Readonly<Record<string, ReadonlyArray<Agent>>>;
    readonly sessionOpenQuestions?: Readonly<Record<string, ReadonlyArray<OpenQuestion>>>;
    readonly sessionResolveThreads?: Readonly<Record<string, ReadonlyArray<ResolveThread>>>;
    readonly mountPrLinks?: LiveThreadsState['mountPrLinks'];
    readonly sessionResolveAttempts?: Readonly<Record<string, ReadonlyArray<ResolveAttempt>>>;
    readonly sessionProjectMounts?: Readonly<
      Record<
        string,
        ReadonlyArray<{
          readonly mountId: MountId;
          readonly worktreePath: string | null;
          readonly lastWorktreePath: string | null;
        }>
      >
    >;
  };

type Params = {
  readonly state: State;
  readonly sessionId: SessionId;
  readonly reason: SessionAttentionReason | NotificationPlaceReason | null;
  readonly mountId?: MountId | null;
  readonly subject?: 'note' | 'comment';
};

type MountPathParams = {
  readonly state: State;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
};

const mountPathOf = ({ state, sessionId, mountId }: MountPathParams): string | null => {
  if (mountId === null) {
    return null;
  }
  const mount = state.sessionProjectMounts?.[sessionId]?.find(
    (candidate) => candidate.mountId === mountId,
  );
  return mount === undefined ? null : (mount.worktreePath ?? mount.lastWorktreePath);
};

type LiveThreadsInParams = {
  readonly state: State;
  readonly sessionId: SessionId;
};

const liveThreadsIn = ({ state, sessionId }: LiveThreadsInParams): ReadonlyArray<ResolveThread> =>
  liveThreadsOf({
    state: {
      mountGithub: state.mountGithub ?? {},
      mountRequests: state.mountRequests ?? {},
      sessionMounts: state.sessionMounts ?? {},
      sessionProjectMounts: {},
      mountPrLinks: state.mountPrLinks,
    },
    sessionId,
    threads: state.sessionResolveThreads?.[sessionId] ?? [],
  });

const latestAgent = ({ agents }: { readonly agents: ReadonlyArray<Agent> }): Agent | null =>
  agents.reduce<Agent | null>(
    (latest, agent) => (latest === null || agent.ordinal > latest.ordinal ? agent : latest),
    null,
  );

export const attentionPlace = ({
  state,
  sessionId,
  reason,
  mountId = null,
  subject,
}: Params): PlaceRequest => {
  const liveThreads = liveThreadsIn({ state, sessionId });
  const threadMountId =
    mountId ??
    (reason === null
      ? null
      : attentionThreadMountIdOf({
          state: { ...state, sessionResolveThreads: { [sessionId]: liveThreads } },
          sessionId,
          reason,
          subject,
        }));
  const mountPath = mountPathOf({ state, sessionId, mountId: threadMountId });
  if (reason === 'run-paused-at-limit') {
    const session = sessionById(state.sessions, sessionId);
    const [limitRoot] =
      session === undefined
        ? []
        : autoLimitRootsOf({ state, session, agents: state.sessionPhaseRuns[sessionId] ?? [] });
    return limitRoot === undefined
      ? sessionPlace({ sessionId })
      : agentPlace({ sessionId, agentId: limitRoot.id });
  }
  if (reason === 'auto-needs-you') {
    const session = sessionById(state.sessions, sessionId);
    const [root] =
      session === undefined
        ? []
        : heldFirstRootsOf({
            state,
            sessionId,
            roots: autoWaitRootsOf({
              state,
              session,
              agents: state.sessionPhaseRuns[sessionId] ?? [],
            }),
          });
    return root === undefined
      ? sessionPlace({ sessionId })
      : agentPlace({ sessionId, agentId: root.id });
  }
  if (reason === 'open-question') {
    const [waiting] = waitingQuestionsOf({
      questions: askedQuestionsOf({ state, sessionId }),
      agents: state.sessionPhaseRuns[sessionId] ?? [],
    });
    return questionOwnPlace({ sessionId, question: waiting });
  }
  if (
    reason === 'plan-approval' ||
    reason === 'run-stopped' ||
    reason === 'run-waits-for-go' ||
    reason === 'browser-ask'
  ) {
    return sessionPlace({ sessionId });
  }
  if (reason === 'push-failed') {
    return branchPlace({ sessionId, mountPath, tab: 'comments' });
  }
  if (reason === 'ci-failed') {
    return branchPlace({ sessionId, mountPath, tab: 'checks' });
  }
  if (reason === 'history-stopped') {
    return branchPlace({ sessionId, mountPath, tab: 'commits' });
  }
  if (reason === 'fix-needs-you' || reason === 'fix-couldnt-fix') {
    const attention = resolveAttentionOf({
      threads: liveThreads,
      attempts: state.sessionResolveAttempts?.[sessionId] ?? [],
    });
    const comments = reason === 'fix-needs-you' ? attention.needsYou : attention.couldntFix;
    const notes = reason === 'fix-needs-you' ? attention.notesNeedYou : attention.notesCouldntFix;
    const isNoteFirst = subject === undefined ? comments === 0 && notes > 0 : subject === 'note';
    return branchPlace({
      sessionId,
      mountPath,
      tab: isNoteFirst ? 'files' : 'comments',
    });
  }
  if (reason === 'pr-approved' || reason === 'changes-requested' || reason === 'pr-opened') {
    return branchPlace({
      sessionId,
      mountPath,
      tab: branchLandingTabOf({ deepLink: 'pr' }),
    });
  }
  if (reason === null) {
    return sessionPlace({ sessionId });
  }

  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  const errorSession =
    reason === 'agent-error' ? sessionById(state.sessions, sessionId) : undefined;
  const [failedAutoRoot] =
    errorSession === undefined ? [] : autoFailedRootsOf({ state, session: errorSession, agents });
  const target =
    reason === 'needs-approval'
      ? latestAgent({
          agents: agents.filter((agent) =>
            isTurnStatePermissionBlocked({ turnState: state.agentTurnState[agent.id] }),
          ),
        })
      : reason === 'agent-error'
        ? (failedAutoRoot ??
          latestAgent({ agents: agents.filter((agent) => agent.status === 'failed') }))
        : reason === 'unread-reply'
          ? latestAgent({ agents: agents.filter((agent) => agentHasUnread(agent, false)) })
          : reason === 'slack-reply-waiting'
            ? latestAgent({ agents })
            : null;

  if (target === null) {
    return sessionPlace({ sessionId });
  }
  return agentPlace({ sessionId, agentId: target.id });
};
