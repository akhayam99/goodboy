import { useEffect, useState } from 'react';
import type { Agent } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly agent: Agent | null;
};

type TranscriptTrim = 'reading' | 'whole' | 'trimmed';

type Settled = {
  readonly agentId: Agent['id'];
  readonly trim: TranscriptTrim;
};

export const useTranscriptTrim = ({ agent }: Params): TranscriptTrim => {
  const [settled, setSettled] = useState<Settled | null>(null);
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
      .catch(() => false)
      .then((isTrimmed) => {
        if (isCurrent) {
          setSettled({ agentId, trim: isTrimmed ? 'trimmed' : 'whole' });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [agentId, readTranscriptTrim]);

  if (agentId === null) {
    return 'whole';
  }
  return settled?.agentId === agentId ? settled.trim : 'reading';
};
