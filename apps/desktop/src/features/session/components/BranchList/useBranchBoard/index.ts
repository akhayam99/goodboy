import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Agent, Session, SessionMountView } from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { unreadAgentsOf } from '../../../../../store/slices/agents/unreadAgentsOf';
import { useSessionMountHosts } from '../../../../../shared/hooks/useSessionMountHosts';
import { runTurnsOf } from '../../../../auto/runTurnsOf';
import { liveAutoViewsOf } from '../../../../auto/liveAutoViewsOf';
import type { BranchEntry } from '../../../central/branches/branchStoryOf';
import { boardInputsOf } from '../../../central/board/boardInputsOf';
import { branchBoardOf } from '../../../central/board/branchBoardOf';
import type { BoardLead, BranchBoard } from '../../../central/board/boardTypes';
import { useEndedRunIds } from '../../../../../shared/hooks/useEndedRunIds';
import { useTouchedMountIds } from '../../../hooks/useTouchedMountIds';
import { workedMountIdsOf } from '../../../workedMountIdsOf';
import { placedAgentsOf } from '../../../placedAgentsOf';

type Params = {
  readonly session: Session;
  readonly entries: ReadonlyArray<BranchEntry>;
};

export type BranchBoardView = Readonly<{
  board: BranchBoard;
  entryByRowId: ReadonlyMap<string, BranchEntry>;
  newRowIds: ReadonlySet<string>;
  leads: ReadonlyArray<BoardLead>;
}>;

const NO_AGENTS: ReadonlyArray<Agent> = [];

const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];

const NO_MOUNTS: ReadonlyArray<SessionMountView> = [];

export const useBranchBoard = ({ session, entries }: Params): BranchBoardView => {
  const sessionId = session.id;
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const allViews = useAppStore((state) => state.autoTreeViews[sessionId] ?? NO_VIEWS);
  const mounts = useAppStore((state) => state.sessionMounts[sessionId] ?? NO_MOUNTS);
  const questions = useSessionOpenQuestions(sessionId);
  const { mountGithub } = useSessionMountHosts({ sessionId });
  const spanMountIds = useTouchedMountIds({ sessionId });
  const touchedMountIds = useMemo(
    () => workedMountIdsOf({ agents, autoViews: allViews, mounts, touchedMountIds: spanMountIds }),
    [agents, allViews, mounts, spanMountIds],
  );
  const views = useMemo(() => liveAutoViewsOf({ views: allViews, agents }), [agents, allViews]);
  const runTurns = useAppStore(
    useShallow((state) => runTurnsOf({ views, turns: state.agentTurnState })),
  );
  const settledAtByMountId = useMemo(() => {
    const byMount = new Map<string, number>();
    for (const entry of entries) {
      const pr = mountGithub?.[entry.fact.mountId]?.pr;
      const isClosed = entry.fact.request?.state === 'closed';
      const settledAt = Date.parse((isClosed ? pr?.updatedAt : pr?.mergedAt) ?? '');
      if (Number.isFinite(settledAt)) {
        byMount.set(entry.fact.mountId, settledAt);
      }
    }
    return byMount;
  }, [entries, mountGithub]);
  const placedAgents = useMemo(
    () => placedAgentsOf({ agents, autoViews: allViews, mounts, touchedMountIds }),
    [agents, allViews, mounts, touchedMountIds],
  );
  const endedAgentIds = useEndedRunIds({ sessionId });
  const inputs = useMemo(
    () =>
      boardInputsOf({
        agents: placedAgents,
        questions,
        views,
        runTurns,
        endedAgentIds,
        touchedMountIds,
      }),
    [endedAgentIds, placedAgents, questions, runTurns, touchedMountIds, views],
  );
  const board = useMemo(
    () =>
      branchBoardOf({
        session,
        branches: entries.map((entry) => entry.fact),
        ...inputs,
        recencyByMountId: settledAtByMountId,
      }),
    [entries, inputs, settledAtByMountId, session],
  );
  const newRowIds = useMemo(() => {
    const unread = new Set<string>(
      unreadAgentsOf({ agents }).flatMap((agent) =>
        agent.mountId === undefined ? [] : [agent.mountId],
      ),
    );
    return new Set<string>(board.rows.filter((row) => unread.has(row.id)).map((row) => row.id));
  }, [agents, board.rows]);
  const entryByRowId = useMemo(
    () => new Map<string, BranchEntry>(entries.map((entry) => [entry.fact.mountId, entry])),
    [entries],
  );
  return {
    board,
    entryByRowId,
    newRowIds,
    leads: inputs.leads,
  };
};
