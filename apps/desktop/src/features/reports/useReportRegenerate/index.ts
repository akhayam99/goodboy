import { useEffect, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { ReportArtifact, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';

export type ReportRegenerateHandle = Readonly<{
  isRegenerating: boolean;
  canUndo: boolean;
  error: string | null;
  regenerate: (params: RegenerateParams) => Promise<void>;
  retry: () => Promise<void>;
  stop: () => Promise<void>;
  undo: () => Promise<void>;
}>;

type RegenerateParams = {
  readonly hint: string;
};

type Params = Readonly<{
  sessionId: SessionId;
  artifact: ReportArtifact;
}>;

const CHANGED_ELSEWHERE_LINE = 'This report was changed in another window. Nothing was rewritten.';

export const useReportRegenerate = ({ sessionId, artifact }: Params): ReportRegenerateHandle => {
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backTo, setBackTo] = useState<number | null>(null);
  const [lastHint, setLastHint] = useState('');
  const regenerateSessionReport = useAppStore((state) => state.regenerateSessionReport);
  const stopSessionReport = useAppStore((state) => state.stopSessionReport);
  const restoreArtifactRevision = useAppStore((state) => state.restoreArtifactRevision);

  useEffect(() => {
    setError(null);
    setBackTo(null);
    setIsRegenerating(false);
  }, [artifact.id]);

  const regenerate = async ({ hint }: RegenerateParams): Promise<void> => {
    if (isRegenerating) {
      return;
    }
    setIsRegenerating(true);
    setError(null);
    setLastHint(hint);
    try {
      const outcome = await regenerateSessionReport({ sessionId, artifact, hint });
      if (outcome.kind === 'done') {
        setBackTo(outcome.fromRevision);
        return;
      }
      if (outcome.kind === 'dropped') {
        setError(CHANGED_ELSEWHERE_LINE);
        return;
      }
      if (outcome.kind === 'failed') {
        setError(outcome.message);
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const undo = async (): Promise<void> => {
    if (backTo === null) {
      return;
    }
    setError(null);
    try {
      await restoreArtifactRevision({ sessionId, artifact, revision: backTo });
      setBackTo(null);
    } catch (cause) {
      setError(formatError(cause));
    }
  };

  return {
    isRegenerating,
    canUndo: backTo !== null,
    error,
    regenerate,
    retry: () => regenerate({ hint: lastHint }),
    stop: () => stopSessionReport({ sessionId, artifact }),
    undo,
  };
};
