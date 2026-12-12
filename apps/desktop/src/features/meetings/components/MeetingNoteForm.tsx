import { useId, useState } from 'react';
import { Button, FieldError, Textarea } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { isSubmitChord } from '../../../shared/keyboard/isSubmitChord';

type Props = {
  readonly meetingId: MeetingId;
};

const NO_WORKSPACE_LINE = 'Open a workspace first.';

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

  const isEmpty = text.trim() === '';

  return (
    <div data-meeting-note-form="" className="flex min-w-0 flex-col gap-tight">
      <Textarea
        aria-label="New note"
        aria-describedby={problem === null ? undefined : errorId}
        placeholder="Add a note"
        autoGrow
        minRows={2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (isSubmitChord(event.nativeEvent) && !isEmpty && !isSaving) {
            event.preventDefault();
            void save();
          }
        }}
      />
      {isEmpty ? null : (
        <div className="flex items-center">
          <Button
            size="sm"
            variant="secondary"
            isBusy={isSaving}
            busyLabel="Saving note"
            onClick={() => void save()}
          >
            Save note
          </Button>
        </div>
      )}
      <FieldError id={errorId} error={problem} />
    </div>
  );
};
