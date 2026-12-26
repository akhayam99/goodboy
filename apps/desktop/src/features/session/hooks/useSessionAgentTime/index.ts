import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Agent, IsoDateTime, MeasuredTurnSpan, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { sessionAgentTimeOf } from '../../sessionAgentTimeOf';

type Params = {
  readonly sessionId: SessionId;
};

const CLOCK_MS = 30_000;

const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_SPANS: ReadonlyArray<MeasuredTurnSpan> = [];

export const useSessionAgentTime = ({ sessionId }: Params): number => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const spans = useAppStore((state) => state.sessionTurnSpans[sessionId]);
  const loadSessionTurnSpans = useAppStore((state) => state.loadSessionTurnSpans);
  const liveSince = useAppStore(
    useShallow((state) => {
      const since: Record<string, IsoDateTime> = {};
      for (const agent of state.sessionPhaseRuns[sessionId] ?? NO_AGENTS) {
        const turn = state.agentTurnState[agent.id];
        if (turn?.kind === 'running') {
          since[agent.id] = turn.startedAt;
        }
      }
      return since;
    }),
  );
  const isLoaded = spans !== undefined;
  useEffect(() => {
    if (!isLoaded) {
      void loadSessionTurnSpans({ sessionId });
    }
  }, [isLoaded, loadSessionTurnSpans, sessionId]);
  const isTicking =
    Object.keys(liveSince).length > 0 || agents.some((agent) => agent.status === 'running');
  const now = useNow(CLOCK_MS, isTicking);
  return sessionAgentTimeOf({ agents, spans: spans ?? NO_SPANS, liveSince, now });
};
