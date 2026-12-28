import type { MountId, ResolveThread, SessionAttentionReason, SessionId } from '@goodboy/types';
import { agentPlace, branchPlace, sessionPlace } from '../../store';
import type { NotificationPlaceReason } from './notificationPlaceReason';
import { branchLandingTabOf } from '../branch/branchLandingTab';
import type { PlaceRequest } from '../../store/slices/navigation/types';
import { liveThreadsOf } from '../../store/slices/resolve/liveThreads/liveThreadsOf';
import { resolveAttentionOf } from '../../store/slices/resolve/resolveAttention';
import { questionOwnPlace } from './questionOwnPlace';
import { askedQuestionsOf } from '../../store/slices/open-questions/held/askedQuestionsOf';
import { waitingQuestionsOf } from './waitingQuestionsOf';
import { attentionAgentsOf } from './attentionAgentsOf';
import type { AttentionState } from './attentionState';
import { attentionThreadMountIdOf } from './attentionThreadMountIdOf';

type Params = {
  readonly state: AttentionState;
  readonly sessionId: SessionId;
  readonly reason: SessionAttentionReason | NotificationPlaceReason | null;
  readonly mountId?: MountId | null;
  readonly subject?: 'note' | 'comment';
};

type MountPathParams = {
  readonly state: AttentionState;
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
  readonly state: AttentionState;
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

  const [target] = attentionAgentsOf({ state, sessionId, reason });
  return target === undefined
    ? sessionPlace({ sessionId })
    : agentPlace({ sessionId, agentId: target.id });
};
