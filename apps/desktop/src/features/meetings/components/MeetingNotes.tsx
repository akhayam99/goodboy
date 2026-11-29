import { useState } from 'react';
import { Button, EmptyLine, Textarea } from '@goodboy/ui';
import type { MeetingId, ReminderEntry } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';

type Props = {
  readonly meetingId: MeetingId;
  readonly notes: ReadonlyArray<ReminderEntry>;
};

const NO_WORKSPACE_LINE = 'Open a workspace to save notes.';

export const MeetingNotes = ({ meetingId, notes }: Props) => {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const addMeetingNote = useAppStore((state) => state.addMeetingNote);

  const save = async (): Promise<void> => {
    const workspaceId = useAppStore.getState().currentWorkspaceId;
    if (workspaceId === null) {
      setProblem(NO_WORKSPACE_LINE);
      return;
    }
    setProblem(null);
    setIsSaving(true);
    try {
      const result = await addMeetingNote({ workspaceId, meetingId, text, now: Date.now() });
      if (result.isOk) {
        setText('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div data-meeting-notes="" className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-2">
        <Textarea
          aria-label="New note"
          placeholder="Jot a note for this meeting"
          autoGrow
          minRows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            isBusy={isSaving}
            busyLabel="Saving note"
            disabled={text.trim() === ''}
            onClick={() => void save()}
          >
            Save note
          </Button>
          {problem === null ? null : (
            <span role="alert" className="text-meta text-danger">
              {problem}
            </span>
          )}
        </div>
      </div>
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
};
