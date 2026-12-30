import type { ProviderRunId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { limitResetWordsOf } from '../../limitResetWordsOf';

type Params = {
  readonly runId: ProviderRunId | null;
};

export const useLimitContinueWords = ({ runId }: Params): string | null => {
  const resetAtMs = useAppStore((state) => {
    const stop = runId === null ? undefined : state.limitStops[runId];
    return stop?.isScheduled === true ? stop.resetAtMs : null;
  });
  const nowMs = useNow(30_000, resetAtMs !== null);
  if (resetAtMs === null) {
    return null;
  }
  if (resetAtMs <= nowMs) {
    return 'Continues in a moment.';
  }
  return `Continues ${limitResetWordsOf({ resetAtMs, nowMs })}, or when you next open this workspace.`;
};
