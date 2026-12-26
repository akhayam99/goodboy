import { useCallback, useEffect, useState } from 'react';
import type { Agent } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';

type Params = {
  readonly agent: Agent | null;
};

type TranscriptTrim =
  | { readonly kind: 'reading' | 'whole' | 'trimmed' }
  | { readonly kind: 'failed'; readonly error: Error; readonly retry: () => void };

type Settled = {
  readonly agentId: Agent['id'];
  readonly outcome: boolean | Error;
};

export const useTranscriptTrim = ({ agent }: Params): TranscriptTrim => {
  const [settled, setSettled] = useState<Settled | null>(null);
  const [attempt, setAttempt] = useState(0);
  const readTranscriptTrim = useAppStore((state) => state.readTranscriptTrim);
  const hasRun =
    agent !== null && (agent.startedAt !== undefined || agent.lastFinishedAt !== undefined);
  const agentId = hasRun ? agent.id : null;

  useEffect(() => {
    if (agentId === null) {
      return;
    }
    let isCurrent = true;
    void readTranscriptTrim({ agentId })
      .catch((error: unknown) => (error instanceof Error ? error : new Error(formatError(error))))
      .then((outcome) => {
        if (isCurrent) {
          setSettled({ agentId, outcome });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [agentId, attempt, readTranscriptTrim]);

  const retry = useCallback(() => {
    setSettled(null);
    setAttempt((previous) => previous + 1);
  }, []);

  if (agentId === null) {
    return { kind: 'whole' };
  }
  if (settled === null || settled.agentId !== agentId) {
    return { kind: 'reading' };
  }
  if (settled.outcome instanceof Error) {
    return { kind: 'failed', error: settled.outcome, retry };
  }
  return { kind: settled.outcome ? 'trimmed' : 'whole' };
};
