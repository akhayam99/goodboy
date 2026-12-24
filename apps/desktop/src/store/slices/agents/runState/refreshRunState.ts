import type { Agent, SessionId } from '@goodboy/types';
import type { AutoChildRouting } from '../../../../features/auto/autoChildRoutingOf';
import { invokeAgentList } from '../../../../features/workflows/workflows';
import { READ_FAILED } from '../../notifications/errorRecovery';
import { runStateReads } from './runStateReads';
import { withAgentPicks } from './withAgentPicks';
import type { GetFn, SetFn } from '../types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type Params = {
  readonly sessionId: SessionId;
};

type MergeParams = {
  readonly before: ReadonlyArray<Agent>;
  readonly current: ReadonlyArray<Agent>;
  readonly stored: ReadonlyArray<Agent>;
};

const FACT_KEYS = [
  'status',
  'runId',
  'startedAt',
  'completedAt',
  'lastFinishedAt',
  'doneAt',
  'stoppedAt',
  'stoppedBy',
] as const satisfies ReadonlyArray<keyof Agent>;

const PICK_KEYS = ['providerOverride', 'modelOverride', 'effort'] as const satisfies ReadonlyArray<
  keyof Agent
>;

const storedPicksOf = ({
  before,
  current,
  stored,
}: MergeParams): ReadonlyMap<Agent['id'], AutoChildRouting> => {
  const beforeById = new Map(before.map((agent) => [agent.id, agent]));
  const currentById = new Map(current.map((agent) => [agent.id, agent]));
  return new Map(
    stored.flatMap((row): ReadonlyArray<readonly [Agent['id'], AutoChildRouting]> => {
      const known = beforeById.get(row.id);
      const shown = currentById.get(row.id);
      if (known === undefined || shown === undefined) {
        return [];
      }
      const isPickedHere = PICK_KEYS.some((key) => known[key] !== shown[key]);
      const isMoved = PICK_KEYS.some((key) => row[key] !== undefined && row[key] !== known[key]);
      if (isPickedHere || !isMoved) {
        return [];
      }
      return [
        [
          row.id,
          {
            ...(row.providerOverride === undefined
              ? {}
              : { providerOverride: row.providerOverride }),
            ...(row.modelOverride === undefined ? {} : { modelOverride: row.modelOverride }),
            ...(row.effort === undefined ? {} : { effort: row.effort }),
          },
        ],
      ];
    }),
  );
};

type WrittenParams = {
  readonly before: Agent | undefined;
  readonly current: Agent;
};

const isWrittenHere = ({ before, current }: WrittenParams): boolean =>
  before === undefined || FACT_KEYS.some((key) => before[key] !== current[key]);

const withStoredStatus = ({ before, current, stored }: MergeParams): ReadonlyArray<Agent> => {
  const storedById = new Map(stored.map((agent) => [agent.id, agent]));
  const beforeById = new Map(before.map((agent) => [agent.id, agent]));
  const known = new Set(current.map((agent) => agent.id));
  const merged = current.map((agent) => {
    const row = storedById.get(agent.id);
    if (row === undefined || isWrittenHere({ before: beforeById.get(agent.id), current: agent })) {
      return agent;
    }
    const {
      startedAt: _startedAt,
      completedAt: _completedAt,
      lastFinishedAt: _lastFinishedAt,
      doneAt: _doneAt,
      stoppedAt: _stoppedAt,
      stoppedBy: _stoppedBy,
      runId: _runId,
      ...rest
    } = agent;
    return {
      ...rest,
      status: row.status,
      ...(row.runId == null ? {} : { runId: row.runId }),
      ...(row.startedAt === undefined ? {} : { startedAt: row.startedAt }),
      ...(row.completedAt === undefined ? {} : { completedAt: row.completedAt }),
      ...(row.lastFinishedAt === undefined ? {} : { lastFinishedAt: row.lastFinishedAt }),
      ...(row.doneAt === undefined ? {} : { doneAt: row.doneAt }),
      ...(row.stoppedAt === undefined ? {} : { stoppedAt: row.stoppedAt }),
      ...(row.stoppedBy === undefined ? {} : { stoppedBy: row.stoppedBy }),
    };
  });
  return [
    ...merged,
    ...stored.filter((agent) => !known.has(agent.id) && !beforeById.has(agent.id)),
  ];
};

export const refreshRunState = ({ set, get }: Deps) => {
  return async ({ sessionId }: Params): Promise<void> => {
    const claim = runStateReads.claim({ key: sessionId });
    const before = get().sessionPhaseRuns[sessionId] ?? [];
    try {
      const stored = await invokeAgentList(sessionId);
      if (!claim.isCurrent()) {
        return;
      }
      set((state) => {
        const current = state.sessionPhaseRuns[sessionId] ?? [];
        return withAgentPicks({
          state: {
            ...state,
            sessionPhaseRuns: {
              ...state.sessionPhaseRuns,
              [sessionId]: withStoredStatus({ before, current, stored }),
            },
          },
          sessionId,
          picks: storedPicksOf({ before, current, stored }),
        });
      });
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
