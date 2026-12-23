import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../../store';
import { MARK_AFTER_MS, markWaitOf } from '../../lib/markWaitOf';
import { scopedRunsOf } from './scopedRunsOf';

type Params = {
  readonly scope: string | null;
  readonly sessionId?: string | null;
};

type ClaimParams = {
  readonly key: string;
  readonly word?: string | null;
  readonly task: () => Promise<unknown>;
};

type Settled = {
  hasFailed: boolean;
  error: unknown;
};

type Entry = {
  readonly key: string;
  readonly startedAt: number;
};

const NO_KEYS: ReadonlySet<string> = new Set();

type EntriesParams = {
  readonly joined: string;
};

const scopedEntriesOf = ({ joined }: EntriesParams): ReadonlyArray<Entry> =>
  joined === ''
    ? []
    : joined.split('\n').map((line) => {
        const at = line.lastIndexOf('@');
        return { key: line.slice(0, at), startedAt: Number(line.slice(at + 1)) };
      });

export type ScopedRuns = {
  readonly pendingKeys: ReadonlySet<string>;
  readonly claim: (params: ClaimParams) => Promise<boolean>;
};

export const useScopedRuns = ({ scope, sessionId = null }: Params): ScopedRuns => {
  const joined = useAppStore((state) => scopedRunsOf({ runs: state.actionRuns, scope }));
  const entries = useMemo(() => scopedEntriesOf({ joined }), [joined]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const dueTimes = entries
      .map((entry) => entry.startedAt + MARK_AFTER_MS)
      .filter((dueAt) => dueAt > now);
    if (dueTimes.length === 0) {
      return undefined;
    }
    const nextDueAt = Math.min(...dueTimes);
    const timer = setTimeout(
      () => setNow(Math.max(Date.now(), nextDueAt)),
      Math.max(0, nextDueAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [entries, now]);

  const pendingKeys = useMemo(
    () =>
      entries.length === 0
        ? NO_KEYS
        : new Set(
            entries
              .filter((entry) => markWaitOf({ startedAt: entry.startedAt, now }) === 0)
              .map((entry) => entry.key),
          ),
    [entries, now],
  );

  const claim = useCallback(
    async ({ key, word = null, task }: ClaimParams): Promise<boolean> => {
      if (scope === null) {
        return false;
      }
      const settled: Settled = { hasFailed: false, error: null };
      const status = await useAppStore.getState().runAction({
        key: `${scope}:${key}`,
        sessionId,
        actionId: key,
        choice: null,
        word,
        task: async () => {
          try {
            await task();
          } catch (error) {
            settled.hasFailed = true;
            settled.error = error;
          }
          return null;
        },
      });
      if (status === 'busy') {
        return false;
      }
      if (settled.hasFailed) {
        throw settled.error;
      }
      return true;
    },
    [scope, sessionId],
  );

  return useMemo(() => ({ pendingKeys, claim }), [claim, pendingKeys]);
};
