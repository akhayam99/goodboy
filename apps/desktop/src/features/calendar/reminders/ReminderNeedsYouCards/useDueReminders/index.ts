import { useMemo } from 'react';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useNow } from '../../../../../shared/hooks/useNow';
import { dueCapturesOf } from '../../../../capture/dueCapturesOf';

type Params = Record<never, never>;

const DUE_CLOCK_MS = 30_000;

export const useDueReminders = ({}: Params): ReadonlyArray<ReminderEntry> => {
  const entries = useAppStore((state) => state.captureEntries);
  const now = useNow(DUE_CLOCK_MS);
  return useMemo(() => dueCapturesOf({ entries, now }), [entries, now]);
};
