import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { captureStartHint } from '../../../../../store/slices/startHints/captureStartHint';
import { isReportedError } from '../../../../../store/slices/notifications/reportedError';
import type { AgentKindRouting } from '../../../../session/agent-kind';
import { checkWorkLockOf } from '../../../../branch/checks/checkWorkLockOf';
import { startFixes } from '../../../startFixes';
import { useFixStartedToast } from '../../../hooks/useFixStartedToast';
import { fixCommentsAgentName } from '../../../fixCommentsAgentName';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId?: MountId | null;
  readonly routing: AgentKindRouting;
  readonly threadIds: ReadonlyArray<string>;
  readonly hint: string;
  readonly hintScope?: string;
  readonly onStarted: () => void;
};

export type FixLaunch = {
  readonly isStarting: boolean;
  readonly blockedReason: string | null;
  readonly error: string | null;
  readonly start: () => Promise<void>;
};

export const useFixLaunch = ({
  sessionId,
  mountId = null,
  routing,
  threadIds,
  hint,
  hintScope,
  onStarted,
}: Params): FixLaunch => {
  const announceStart = useFixStartedToast();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = threadIds.length;
  const blockedReason = useAppStore((state) => checkWorkLockOf({ state, sessionId, mountId }));

  const start = async (): Promise<void> => {
    if (isStarting || count === 0) {
      return;
    }
    const state = useAppStore.getState();
    const capture =
      hintScope === undefined ? null : captureStartHint({ state, sessionId, scope: hintScope });
    setIsStarting(true);
    setError(null);
    try {
      const started = await startFixes({
        getState: useAppStore.getState,
        sessionId,
        mountId,
        threadIds,
        routing,
        hint: capture === null ? hint : capture.text,
        name: fixCommentsAgentName({ count }),
      });
      if (capture !== null) {
        state.settleStartHint({ capture });
      }
      announceStart({ sessionId, started, count });
      onStarted();
    } catch (caught) {
      if (!isReportedError(caught)) {
        setError(formatError(caught));
      }
    } finally {
      setIsStarting(false);
    }
  };

  return { isStarting, blockedReason, error, start };
};
