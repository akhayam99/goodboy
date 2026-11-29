import { useId, useState } from 'react';
import { Button, FieldError, Textarea } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';

type Props = {
  readonly meetingId: MeetingId;
};

const NO_WORKSPACE_LINE = 'Open a workspace to save notes.';

export const MeetingNoteForm = ({ meetingId }: Props) => {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const errorId = useId();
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
    <div className="flex min-w-0 flex-col gap-2">
      <Textarea
        aria-label="New note"
        aria-describedby={problem === null ? undefined : errorId}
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
        <FieldError id={errorId} error={problem} />
      </div>
    </div>
  );
};
