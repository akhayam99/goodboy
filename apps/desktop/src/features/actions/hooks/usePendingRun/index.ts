import { useAppStore } from '../../../../store';
import { selectActionRun } from '../../../../store/slices/action-runs/selectActionRun';
import { useNow } from '../../../../shared/hooks/useNow';
import { pendingSecondsOf } from '../../pendingSecondsOf';
import { usePendingMark } from '../usePendingMark';

type Params = {
  readonly key: string | null;
};

export type PendingRun = {
  readonly actionId: string;
  readonly word: string | null;
  readonly seconds: number | null;
};

export const usePendingRun = ({ key }: Params): PendingRun | null => {
  const run = useAppStore((state) => selectActionRun({ state, key }));
  const pending = run !== null && run.phase === 'pending' ? run : null;
  const isMarked = usePendingMark({
    startedAt: pending?.startedAt ?? null,
    token: pending?.token ?? null,
  });
  const now = useNow(1_000, pending !== null);
  if (pending === null || !isMarked) {
    return null;
  }
  return {
    actionId: pending.actionId,
    word: pending.word,
    seconds: pendingSecondsOf({ startedAt: pending.startedAt, now }),
  };
};
