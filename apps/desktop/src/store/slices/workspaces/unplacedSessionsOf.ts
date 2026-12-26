import type { SessionBranchMark } from '@goodboy/db';
import type { Agent, OpenQuestion, Session, SessionId, SessionStage } from '@goodboy/types';
import { settledOutcomeOf } from '../session-view/settledOutcomeOf';
import { isRunOwnedHere } from '../sessions/reconcileSessionRuns';

export type UnplacedLane = Exclude<SessionStage, 'attention'>;

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly agentsBySession: ReadonlyMap<string, ReadonlyArray<Agent>>;
  readonly openQuestions: Readonly<Record<string, ReadonlyArray<OpenQuestion>>>;
  readonly branchMarks: ReadonlyArray<SessionBranchMark> | null;
};

type FailedParams = {
  readonly session: Session;
  readonly agents: ReadonlyArray<Agent>;
};

type LaneParams = FailedParams & {
  readonly mark: SessionBranchMark | null;
  readonly isBranchRead: boolean;
};

const hasFailure = ({ session, agents }: FailedParams): boolean =>
  session.state.kind === 'error' ||
  agents.some((agent) => agent.status === 'failed' || agent.status === 'stopped');

const unplacedLaneOf = ({
  session,
  agents,
  mark,
  isBranchRead,
}: LaneParams): UnplacedLane | null => {
  const running = agents.filter((agent) => agent.status === 'running');
  const isRunningHere = running.length > 0 && running.every((agent) => isRunOwnedHere({ agent }));
  const hasRequest = mark !== null && mark.requestCount > 0;
  if (isRunningHere) {
    const isFailureOpen = hasRequest || !isBranchRead;
    return isFailureOpen && hasFailure({ session, agents }) ? 'running' : null;
  }
  if (hasRequest) {
    return mark.openRequestCount > 0 ? 'review' : 'done';
  }
  if (!isBranchRead || running.length > 0) {
    return 'building';
  }
  if (mark === null) {
    return null;
  }
  const isBranchless = mark.hasFolder;
  if (settledOutcomeOf({ agents, artifacts: [], isBranchless }) === null) {
    return null;
  }
  return isBranchless ? 'done' : 'building';
};

export const unplacedSessionsOf = ({
  sessions,
  agentsBySession,
  openQuestions,
  branchMarks,
}: Params): ReadonlyMap<SessionId, UnplacedLane> => {
  const markOf = new Map((branchMarks ?? []).map((mark) => [mark.sessionId, mark]));
  return new Map(
    sessions.flatMap((session): ReadonlyArray<readonly [SessionId, UnplacedLane]> => {
      if ((openQuestions[session.id] ?? []).some((question) => question.status === 'open')) {
        return [];
      }
      const lane = unplacedLaneOf({
        session,
        agents: agentsBySession.get(session.id) ?? [],
        mark: markOf.get(session.id) ?? null,
        isBranchRead: branchMarks !== null,
      });
      return lane === null ? [] : [[session.id, lane]];
    }),
  );
};
