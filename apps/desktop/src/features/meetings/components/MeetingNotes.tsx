import { EmptyLine } from '@goodboy/ui';
import type { MeetingId, ReminderEntry } from '@goodboy/types';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { MeetingNoteForm } from './MeetingNoteForm';

type Props = {
  readonly meetingId: MeetingId;
  readonly notes: ReadonlyArray<ReminderEntry>;
};

export const MeetingNotes = ({ meetingId, notes }: Props) => (
  <div data-meeting-notes="" className="flex min-w-0 flex-col gap-3">
    <MeetingNoteForm meetingId={meetingId} />
    {notes.length === 0 ? <EmptyLine>No notes on this meeting yet.</EmptyLine> : null}
    {notes.length > 0 ? (
      <ul className="flex flex-col gap-2">
        {notes.map((note) => (
          <li key={note.id} className="flex min-w-0 flex-col gap-0.5">
            <span className="whitespace-pre-wrap text-body text-foreground">{note.text}</span>
            <span className="text-meta text-faint-foreground">
              {formatDateTime({ at: note.createdAt })}
            </span>
          </li>
        ))}
      </ul>
    ) : null}
  </div>
);
