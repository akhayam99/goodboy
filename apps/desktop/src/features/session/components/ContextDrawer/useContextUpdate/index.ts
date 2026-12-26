import { useState } from 'react';
import type { SessionId } from '@goodboy/types';
import {
  useAppStore,
  useContextUpdatedAt,
  useSummarizerPending,
  useSummarizerRound,
  useSummarizerStatus,
} from '../../../../../store';
import type { SummarizerRound } from '../../../../../store/slices/summaries/state';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { useNow } from '../../../../../shared/hooks/useNow';
import {
  contextUpdateHint,
  contextUpdatePhase,
  type ContextUpdatePhase,
} from '../contextUpdateCopy';

type Params = {
  readonly sessionId: SessionId;
};

export type ContextUpdate = {
  readonly phase: ContextUpdatePhase;
  readonly age: string | null;
  readonly hint: string;
  readonly error: string | null;
  readonly round: SummarizerRound | null;
  readonly canUpdate: boolean;
  readonly update: () => void;
};

export const useContextUpdate = ({ sessionId }: Params): ContextUpdate => {
  const now = useNow(30_000);
  const { status, lastAttempt, error } = useSummarizerStatus(sessionId);
  const lastUpdate = useContextUpdatedAt({ sessionId });
  const round = useSummarizerRound(sessionId);
  const pending = useSummarizerPending(sessionId);
  const requestContextUpdate = useAppStore((state) => state.requestContextUpdate);
  const retrySummarizer = useAppStore((state) => state.retrySummarizer);
  const [requestedAt, setRequestedAt] = useState<string | null>(null);
  const phase = contextUpdatePhase({ status, pending, round, requestedAt });
  const hasContext = lastUpdate !== null;

  const update = () => {
    setRequestedAt(new Date().toISOString());
    if (phase === 'failed' && lastAttempt !== null) {
      retrySummarizer(sessionId);
      return;
    }
    requestContextUpdate(sessionId);
  };

  return {
    phase,
    age: lastUpdate === null ? null : formatAge({ from: lastUpdate, now }),
    hint: contextUpdateHint({ phase, pendingTurns: pending.turns, hasContext }),
    error,
    round,
    canUpdate: phase === 'failed' || (phase === 'idle' && hasContext),
    update,
  };
};
