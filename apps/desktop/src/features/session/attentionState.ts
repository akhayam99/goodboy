import type {
  Agent,
  AgentId,
  MountId,
  OpenQuestion,
  ResolveAttempt,
  ResolveThread,
  Session,
  SessionId,
} from '@goodboy/types';
import type { LiveThreadsState } from '../../store/slices/resolve/liveThreads/liveThreadsOf';
import type { AutoWaitState } from '../../store/slices/session-view/autoRoots/autoWaitRootsOf';
import type { AttentionThreadState } from './attentionThreadMountIdOf';

export type AttentionState = AutoWaitState &
  AttentionThreadState & {
    readonly sessions: ReadonlyArray<Session>;
    readonly currentSessionId?: SessionId | null;
    readonly selectedAgentId?: Readonly<Record<SessionId, AgentId | null>>;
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
