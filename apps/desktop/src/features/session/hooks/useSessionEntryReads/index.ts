import { useCallback, useEffect, useRef } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionEntryReadOf } from '../../../../store/slices/session-view/entry/sessionEntryReadOf';
import type { FactRead } from '../../../../shared/lib/factRead';
import { usePoll } from '../../../../shared/lib/usePoll';
import { useSessionWorkLoads } from '../useSessionWorkLoads';

const ENTRY_RETRY_MS = 2_000;

type Params = {
  readonly sessionId: SessionId;
};

type Result = {
  readonly entryRead: FactRead;
  readonly retry: () => void;
};

export const useSessionEntryReads = ({ sessionId }: Params): Result => {
  const entryRead = useAppStore((state) => sessionEntryReadOf({ state, sessionId }));
  const loadPhaseRunsForSession = useAppStore((state) => state.loadPhaseRunsForSession);
  const loadSessionPlans = useAppStore((state) => state.loadSessionPlans);
  const loadSessionEvents = useAppStore((state) => state.loadSessionEvents);
  const loadSessionOpenQuestions = useAppStore((state) => state.loadSessionOpenQuestions);
  const loadSessionNextStepOutcomes = useAppStore((state) => state.loadSessionNextStepOutcomes);
  const loadSessionLiveWork = useAppStore((state) => state.loadSessionLiveWork);
  const openSessionAgents = useAppStore((state) => state.openSessionAgents);
  useSessionWorkLoads({ sessionId });

  const readMissing = useCallback((): void => {
    const state = useAppStore.getState();
    if (state.sessionNextStepOutcomes[sessionId] === undefined) {
      loadSessionNextStepOutcomes({ sessionId }).catch((error: unknown) => {
        console.error('[entry] next step outcomes load failed', error);
      });
    }
    if (state.sessionLiveWork[sessionId] === undefined) {
      loadSessionLiveWork({ sessionId }).catch((error: unknown) => {
        console.error('[entry] live work load failed', error);
      });
    }
  }, [loadSessionLiveWork, loadSessionNextStepOutcomes, sessionId]);

  const openingRef = useRef<SessionId | null>(null);
  const readOpened = useCallback((): void => {
    if (openingRef.current === sessionId) {
      return;
    }
    const state = useAppStore.getState();
    const isBeside = state.currentSessionId !== sessionId;
    const reads = [
      ...(state.lightAgentSessions[sessionId] === true
        ? [openSessionAgents({ sessionId, isBeside })]
        : []),
      ...(state.sessionPlans[sessionId] === undefined ? [loadSessionPlans(sessionId)] : []),
    ];
    if (reads.length === 0) {
      return;
    }
    openingRef.current = sessionId;
    Promise.all(reads)
      .catch((error: unknown) => {
        console.error('[entry] agents and plans load failed', error);
      })
      .finally(() => {
        if (openingRef.current === sessionId) {
          openingRef.current = null;
        }
      });
  }, [loadSessionPlans, openSessionAgents, sessionId]);

  const readAgain = useCallback((): void => {
    readOpened();
    readMissing();
  }, [readMissing, readOpened]);

  useEffect(() => {
    if (useAppStore.getState().currentSessionId !== sessionId) {
      readOpened();
    }
    readMissing();
  }, [readMissing, readOpened, sessionId]);
  usePoll({
    run: readAgain,
    everyMs: ENTRY_RETRY_MS,
    isEnabled: entryRead === 'reading',
    isImmediate: false,
    restartKey: sessionId,
  });

  const retry = useCallback((): void => {
    const state = useAppStore.getState();
    loadPhaseRunsForSession(sessionId).catch((error: unknown) => {
      console.error('[entry] agents load failed', error);
    });
    if (state.sessionEvents[sessionId] === undefined) {
      loadSessionEvents({ sessionId }).catch((error: unknown) => {
        console.error('[entry] events load failed', error);
      });
    }
    if (state.sessionOpenQuestions[sessionId] === undefined) {
      void loadSessionOpenQuestions(sessionId);
    }
    readAgain();
  }, [loadPhaseRunsForSession, loadSessionEvents, loadSessionOpenQuestions, readAgain, sessionId]);

  return { entryRead, retry };
};
