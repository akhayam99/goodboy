import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { dueCapturesOf } from '../../dueCapturesOf';

type Params = Record<never, never>;

type LateNotes = Readonly<{
  isLate: boolean;
  words: string;
}>;

const LATE_CLOCK_MS = 15_000;

export const useLateNotes = ({}: Params): LateNotes => {
  const entries = useAppStore((state) => state.captureEntries);
  const now = useNow(LATE_CLOCK_MS);
  const late = useMemo(() => dueCapturesOf({ entries, now }).length, [entries, now]);
  return {
    isLate: late > 0,
    words: late === 1 ? '1 reminder is late' : `${late} reminders are late`,
  };
};
