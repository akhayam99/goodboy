import type { AgentId, SessionId } from '@goodboy/types';
import { listMessagesForAgent, listTurnEventEntriesForAgent } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { READ_FAILED } from '../notifications/errorRecovery';
import { purgedAgentIds } from '../sessions/sessionMutators';
import { flushTurnEvents } from '../transcripts/buffer';
import { mergeTranscript } from '../transcripts/mergeTranscript';
import { transcriptReads } from './transcriptReads';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly isSelecting: boolean;
};

export const readWholeTranscript = async ({
  set,
  get,
  sessionId,
  agentId,
  isSelecting,
}: Params): Promise<boolean> => {
  const claim = transcriptReads.claim({ key: agentId });
  const startedAt = performance.now();
  flushTurnEvents();
  try {
    const [messages, stored] = await Promise.all([
      listMessagesForAgent(tauriDatabase, agentId),
      listTurnEventEntriesForAgent({ db: tauriDatabase, agentId }),
    ]);
    if (!claim.isCurrent() || purgedAgentIds.has(agentId)) {
      return true;
    }
    if (import.meta.env.DEV) {
      console.log(
        `[perf] selectAgent:full ${(performance.now() - startedAt).toFixed(0)}ms (${stored.length} events)`,
      );
    }
    flushTurnEvents();
    set((state) => {
      const live = state.transcripts[agentId];
      if (live === undefined) {
        return state;
      }
      return {
        transcripts: { ...state.transcripts, [agentId]: mergeTranscript({ stored, live }) },
        transcriptGaps: { ...state.transcriptGaps, [agentId]: undefined },
        ...(isSelecting ? { messages: { ...state.messages, [sessionId]: messages } } : {}),
      };
    });
    return true;
  } catch (error) {
    if (!claim.isCurrent() || get().transcripts[agentId] === undefined) {
      return true;
    }
    set((state) => ({ transcriptGaps: { ...state.transcriptGaps, [agentId]: 'failed' } }));
    void get().reportError({
      recovery: READ_FAILED,
      title: "Couldn't read the whole chat of this agent",
      error,
      sessionId,
      coalesceKey: `transcript-read:${agentId}`,
      retry: () => readWholeTranscript({ set, get, sessionId, agentId, isSelecting: false }),
    });
    return false;
  }
};
