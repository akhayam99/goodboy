import { Button, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import type { ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { reminderOwnerOf } from '../../../../calendar/reminders/reminderOwnerOf';

type Props = {
  readonly entry: ReminderEntry;
};

export const NoteOrigin = ({ entry }: Props) => {
  const { meetingId } = entry;
  const meetingTitle = useAppStore((state) =>
    meetingId === null
      ? null
      : (state.meetingsList?.find(({ meeting }) => meeting.id === meetingId)?.meeting
          .titleSnapshot ?? ''),
  );
  const context = useAppStore((state) => reminderOwnerOf({ state, reminder: entry }).context);
  const open = (): void => {
    const state = useAppStore.getState();
    const { place } = reminderOwnerOf({ state, reminder: entry });
    if (place !== null) {
      state.closeNotes();
      state.navigate({ to: place });
      return;
    }
    if (meetingId !== null) {
      state.closeNotes();
      state.showMeeting({ meetingId });
    }
  };
  const label =
    meetingTitle === null ? context : meetingTitle === '' ? 'The meeting' : meetingTitle;
  if (label === null) {
    return null;
  }
  const Icon = meetingTitle === null ? CONCEPT_ICONS.sessions : CONCEPT_ICONS.calendar;
  return (
    <div className="flex min-w-0">
      <Button variant="quiet" size="xs" isFlush onClick={open} className="min-w-0 justify-start">
        <Icon size={ICON_SIZE.row} aria-hidden className="shrink-0" />
        <span className="min-w-0 truncate">{label}</span>
      </Button>
    </div>
  );
};
