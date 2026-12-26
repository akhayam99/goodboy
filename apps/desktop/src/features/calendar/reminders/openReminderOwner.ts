import { useAppStore } from '../../../store';
import type { ReminderOwner } from './reminderOwnerOf';

type Params = {
  readonly owner: ReminderOwner;
};

export const openReminderOwner = ({ owner }: Params): void => {
  if (owner.place === null) {
    useAppStore.getState().openNotes({ entryId: owner.reminder.id });
    return;
  }
  useAppStore.getState().navigate({ to: owner.place });
};
