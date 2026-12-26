import { useEffect, useState } from 'react';
import type { AgentId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly sessionId: Session['id'];
  readonly agentId: AgentId | null;
  readonly isActive: boolean;
  readonly isSelecting: boolean;
};

type LoadFailure = {
  readonly agentId: AgentId;
  readonly error: Error;
};

type Result = Readonly<{
  isCached: boolean;
  failure: LoadFailure | null;
  retry: () => void;
}>;

export const useTranscriptLoad = ({
  sessionId,
  agentId,
  isActive,
  isSelecting,
}: Params): Result => {
  const isCached = useAppStore((s) =>
    agentId === null ? true : s.transcripts[agentId] !== undefined,
  );
  const isUnread = useAppStore((s) =>
    agentId === null ? false : s.transcriptGaps[agentId] === 'unread',
  );
  const [loadFailure, setLoadFailure] = useState<LoadFailure | null>(null);
  const loadAgentTranscript = useAppStore((s) => s.loadAgentTranscript);
  const isFailed = loadFailure !== null && loadFailure.agentId === agentId;

  useEffect(() => {
    if (!isActive || agentId === null || (isCached && !isUnread) || isFailed) {
      return;
    }
    void loadAgentTranscript(sessionId, agentId, { isSelecting }).catch((error: unknown) =>
      setLoadFailure({
        agentId,
        error: error instanceof Error ? error : new Error(String(error)),
      }),
    );
  }, [
    isActive,
    agentId,
    isCached,
    isUnread,
    isFailed,
    loadAgentTranscript,
    sessionId,
    isSelecting,
  ]);

  return {
    isCached,
    failure: !isCached && isFailed ? loadFailure : null,
    retry: () => setLoadFailure(null),
  };
};
