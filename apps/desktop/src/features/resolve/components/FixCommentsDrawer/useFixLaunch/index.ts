import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { MountId, ResolveLaunchMode, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { captureStartHint } from '../../../../../store/slices/startHints/captureStartHint';
import { isReportedError } from '../../../../../store/slices/notifications/reportedError';
import type { AgentKindRouting } from '../../../../session/agent-kind';
import { checkWorkLockOf } from '../../../../branch/checks/checkWorkLockOf';
import { startFixNow } from '../../../startFixNow';
import { useFixStartedToast } from '../../../hooks/useFixStartedToast';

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
  readonly startedMode: ResolveLaunchMode | null;
  readonly error: string | null;
  readonly start: (mode: ResolveLaunchMode) => Promise<void>;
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
  const [startedMode, setStartedMode] = useState<ResolveLaunchMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const count = threadIds.length;
  const blockedReason = useAppStore((state) => checkWorkLockOf({ state, sessionId, mountId }));

  const start = async (mode: ResolveLaunchMode): Promise<void> => {
    if (startedMode !== null || count === 0) {
      return;
    }
    const state = useAppStore.getState();
    const lock = checkWorkLockOf({ state, sessionId, mountId });
    if (lock !== null) {
      setError(lock);
      return;
    }
    const capture =
      hintScope === undefined ? null : captureStartHint({ state, sessionId, scope: hintScope });
    setStartedMode(mode);
    setError(null);
    try {
      const started = await startFixNow({
        getState: useAppStore.getState,
        sessionId,
        mountId,
        threadIds,
        routing,
        hint: capture === null ? hint : capture.text,
        mode,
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
      setStartedMode(null);
    }
  };

  return { isStarting: startedMode !== null, blockedReason, startedMode, error, start };
};
