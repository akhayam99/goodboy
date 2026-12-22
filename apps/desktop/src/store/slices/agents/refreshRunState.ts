import type { Agent, SessionId } from '@goodboy/types';
import { invokeAgentList } from '../../../features/workflows/workflows';
import { READ_FAILED } from '../notifications/errorRecovery';
import { runStateReads } from './runStateReads';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type Params = {
  readonly sessionId: SessionId;
};

type MergeParams = {
  readonly current: ReadonlyArray<Agent>;
  readonly stored: ReadonlyArray<Agent>;
};

const withStoredStatus = ({ current, stored }: MergeParams): ReadonlyArray<Agent> => {
  const storedById = new Map(stored.map((agent) => [agent.id, agent]));
  const known = new Set(current.map((agent) => agent.id));
  const merged = current.map((agent) => {
    const row = storedById.get(agent.id);
    if (row === undefined) {
      return agent;
    }
    const {
      startedAt: _startedAt,
      completedAt: _completedAt,
      lastFinishedAt: _lastFinishedAt,
      doneAt: _doneAt,
      stoppedAt: _stoppedAt,
      stoppedBy: _stoppedBy,
      ...rest
    } = agent;
    return {
      ...rest,
      status: row.status,
      ...(row.startedAt === undefined ? {} : { startedAt: row.startedAt }),
      ...(row.completedAt === undefined ? {} : { completedAt: row.completedAt }),
      ...(row.lastFinishedAt === undefined ? {} : { lastFinishedAt: row.lastFinishedAt }),
      ...(row.doneAt === undefined ? {} : { doneAt: row.doneAt }),
      ...(row.stoppedAt === undefined ? {} : { stoppedAt: row.stoppedAt }),
      ...(row.stoppedBy === undefined ? {} : { stoppedBy: row.stoppedBy }),
    };
  });
  return [...merged, ...stored.filter((agent) => !known.has(agent.id))];
};

export const refreshRunState = ({ set, get }: Deps) => {
  return async ({ sessionId }: Params): Promise<void> => {
    const claim = runStateReads.claim({ key: sessionId });
    try {
      const stored = await invokeAgentList(sessionId);
      if (!claim.isCurrent()) {
        return;
      }
      set((state) => ({
        sessionPhaseRuns: {
          ...state.sessionPhaseRuns,
          [sessionId]: withStoredStatus({
            current: state.sessionPhaseRuns[sessionId] ?? [],
            stored,
          }),
        },
      }));
      if (get().autoTreeViews[sessionId] !== undefined) {
        await get().loadAutoTrees({ sessionId });
      }
    } catch (error) {
      if (!claim.isCurrent()) {
        return;
      }
      await get().reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the runs of another window",
        error,
        severity: 'warning',
        sessionId,
      });
    }
  };
};
