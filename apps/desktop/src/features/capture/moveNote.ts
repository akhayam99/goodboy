import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../store';

type Params = {
  readonly entry: ReminderEntry;
  readonly at: number;
};

export const moveNote = ({ entry, at }: Params): Promise<{ readonly isOk: boolean }> => {
  const state = useAppStore.getState();
  const target = { workspaceId: entry.workspaceId, entryId: entry.id };
  const isFirst = entry.dueAt === null || at < entry.dueAt;
  return isFirst && entry.repeatRule === null
    ? state.scheduleCapture({ ...target, dueAt: at })
    : state.snoozeCapture({ ...target, snoozedUntil: at });
};
