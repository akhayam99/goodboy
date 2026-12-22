import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { isReportedError } from '../../../store/slices/notifications/reportedError';
import { useScopedRuns } from '../useScopedRuns';

export type PendingActionRun = {
  readonly key: string;
  readonly failureTitle: string;
  readonly task: () => Promise<unknown>;
  readonly word?: string | null;
  readonly hasOwnFact?: boolean;
};

type Params = {
  readonly sessionId?: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly scope?: string | null;
};

type ReportParams = {
  readonly error: unknown;
  readonly failureTitle: string;
};

export type PendingAction = {
  readonly pendingKeys: ReadonlySet<string>;
  readonly run: (params: PendingActionRun) => Promise<boolean>;
};

export const usePendingAction = ({
  sessionId = null,
  workspaceId = null,
  scope = null,
}: Params = {}): PendingAction => {
  const reportError = useAppStore((state) => state.reportError);
  const inFlight = useRef(new Set<string>());
  const isMounted = useRef(true);
  const [localKeys, setLocalKeys] = useState<ReadonlySet<string>>(() => new Set());
  const scoped = useScopedRuns({ scope, sessionId });

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const publish = useCallback(() => {
    if (!isMounted.current) {
      return;
    }
    setLocalKeys(new Set(inFlight.current));
  }, []);

  const report = useCallback(
    ({ error, failureTitle }: ReportParams) => {
      if (isReportedError(error)) {
        return;
      }
      void reportError({
        recovery: CHECK_STATE,
        title: failureTitle,
        error,
        ...(sessionId !== null && { sessionId }),
        ...(workspaceId !== null && { workspaceId }),
      }).catch(() => undefined);
    },
    [reportError, sessionId, workspaceId],
  );

  const run = useCallback(
    async ({
      key,
      failureTitle,
      task,
      word = null,
      hasOwnFact = false,
    }: PendingActionRun): Promise<boolean> => {
      if (scope !== null && !hasOwnFact) {
        try {
          return await scoped.claim({ key, word, task });
        } catch (error) {
          report({ error, failureTitle });
          return false;
        }
      }
      if (inFlight.current.has(key)) {
        return false;
      }
      inFlight.current.add(key);
      publish();
      try {
        await task();
        return true;
      } catch (error) {
        report({ error, failureTitle });
        return false;
      } finally {
        inFlight.current.delete(key);
        publish();
      }
    },
    [publish, report, scope, scoped],
  );

  const pendingKeys = useMemo(
    () => (scope === null ? localKeys : new Set([...localKeys, ...scoped.pendingKeys])),
    [localKeys, scope, scoped.pendingKeys],
  );

  return { pendingKeys, run };
};
