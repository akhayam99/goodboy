import { useCallback, useEffect, useRef, useState } from 'react';
import { isTauriRuntime } from '../../lib/isTauriRuntime';
import { toCommandError, type CommandError } from '../../lib/invokeCommand';
import { newerModelStatusOf } from '../../speechModel/newerModelStatusOf';
import { parsedModelStatusOf } from '../../speechModel/parsedModelStatusOf';
import { transcribeCommands } from '../../speechModel/transcribeCommands';
import { transcribeEvents } from '../../speechModel/transcribeEvents';
import type { ModelStatus } from '../../speechModel/transcribeTypes';

type RunParams = {
  readonly call: () => Promise<ModelStatus>;
};

type ModelStatusControls = {
  readonly status: ModelStatus | null;
  readonly error: CommandError | null;
  readonly isBusy: boolean;
  readonly retry: () => Promise<void>;
  readonly cancel: () => Promise<void>;
};

export const useModelStatus = (): ModelStatusControls => {
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [error, setError] = useState<CommandError | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const latest = useRef<ModelStatus | null>(null);
  const isMounted = useRef(true);

  const apply = useCallback((incoming: unknown): void => {
    const parsed = parsedModelStatusOf({ value: incoming });
    if (!isMounted.current || parsed === null) {
      return;
    }
    const next = newerModelStatusOf({ current: latest.current, incoming: parsed });
    latest.current = next;
    setStatus(next);
  }, []);

  const fail = useCallback((rejection: unknown): void => {
    if (isMounted.current) {
      setError(toCommandError(rejection));
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    let isStopped = false;
    let unlisten: (() => void) | null = null;
    void transcribeEvents.statuses({ onStatus: apply }).then((stop) => {
      if (isStopped) {
        stop();
        return;
      }
      unlisten = stop;
    });
    if (isTauriRuntime()) {
      transcribeCommands.status().then(apply).catch(fail);
    }
    return () => {
      isMounted.current = false;
      isStopped = true;
      unlisten?.();
    };
  }, [apply, fail]);

  const run = useCallback(
    async ({ call }: RunParams): Promise<void> => {
      setIsBusy(true);
      try {
        apply(await call());
        if (isMounted.current) {
          setError(null);
        }
      } catch (rejection: unknown) {
        fail(rejection);
      } finally {
        if (isMounted.current) {
          setIsBusy(false);
        }
      }
    },
    [apply, fail],
  );

  const retry = useCallback(() => run({ call: transcribeCommands.retry }), [run]);
  const cancel = useCallback(() => run({ call: transcribeCommands.cancel }), [run]);

  return { status, error, isBusy, retry, cancel };
};
