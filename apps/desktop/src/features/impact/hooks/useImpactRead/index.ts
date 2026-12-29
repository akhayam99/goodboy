import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import type { QueryResult } from '../../../../shared/types/queryResult';
import { toError } from '../../../../shared/utils/toError';
import { impactWindowStart, type ImpactWindowId } from '../../lib';

export type ImpactReadParams = {
  readonly workspaceId: WorkspaceId;
  readonly windowId: ImpactWindowId;
  readonly isOpen: boolean;
};

export type ImpactRead<T> = {
  readonly result: QueryResult<T>;
  readonly isLoading: boolean;
  readonly retry: () => void;
};

type ReadParams = {
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number | null;
};

type Params<T> = ImpactReadParams & {
  readonly read: (params: ReadParams) => Promise<T>;
};

type Answer<T> = {
  readonly key: string;
  readonly result: QueryResult<T>;
};

export const useImpactRead = <T>({
  workspaceId,
  windowId,
  isOpen,
  read,
}: Params<T>): ImpactRead<T> => {
  const key = `${workspaceId}:${windowId}`;
  const cache = useRef(new Map<string, T>());
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<T> | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const cached = cache.current.get(key);
    if (cached !== undefined) {
      setAnswer({ key, result: { data: cached, error: null } });
      return;
    }
    let isCurrent = true;
    const isStale = () => !isCurrent;
    read({
      workspaceId,
      sinceMs: impactWindowStart({ windowId, nowMs: Date.now() }),
    }).then(
      (data) => {
        if (isStale()) {
          return;
        }
        cache.current.set(key, data);
        setAnswer({ key, result: { data, error: null } });
      },
      (value: unknown) => {
        if (isStale()) {
          return;
        }
        setAnswer({ key, result: { data: null, error: toError({ value }) } });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt, isOpen, key, read, windowId, workspaceId]);

  const retry = useCallback(() => {
    cache.current.delete(key);
    setAnswer(null);
    setAttempt((current) => current + 1);
  }, [key]);

  const result: QueryResult<T> = answer?.key === key ? answer.result : { data: null, error: null };
  return {
    result,
    isLoading: isOpen && result.data === null && result.error === null,
    retry,
  };
};
