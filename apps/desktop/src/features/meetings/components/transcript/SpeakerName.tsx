import { useState } from 'react';
import { Button, FieldError } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { SpeakerPicker } from './SpeakerPicker';
import { SPEAKER_COPY } from './speakerCopy';

type Props = {
  readonly meetingId: MeetingId;
  readonly speakerKey: string;
  readonly label: string;
  readonly previousName: string | null;
  readonly invitees: ReadonlyArray<string>;
};

type Undo = { readonly previousName: string | null };

type WriteParams = { readonly name: string | null };

export const SpeakerName = ({ meetingId, speakerKey, label, previousName, invitees }: Props) => {
  const nameMeetingSpeaker = useAppStore((state) => state.nameMeetingSpeaker);
  const [isPicking, setIsPicking] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const write = async ({ name }: WriteParams): Promise<boolean> => {
    setIsSaving(true);
    try {
      const result = await nameMeetingSpeaker({ meetingId, speakerKey, name, now: Date.now() });
      if (!result.isOk) {
        setProblem(result.error instanceof Error ? result.error.message : 'Try again.');
      }
      return result.isOk;
    } finally {
      setIsSaving(false);
    }
  };

  const pick = async ({ name }: WriteParams): Promise<void> => {
    setProblem(null);
    const isDone = await write({ name });
    if (!isDone) {
      return;
    }
    setUndo({ previousName });
    setIsPicking(false);
  };

  const revert = async (): Promise<void> => {
    if (undo === null) {
      return;
    }
    setProblem(null);
    const isDone = await write({ name: undo.previousName });
    if (isDone) {
      setUndo(null);
    }
  };

  return (
    <span data-speaker={speakerKey} className="flex min-w-0 flex-col gap-tight">
      <span className="flex min-w-0 items-center gap-tight">
        <Button
          size="xs"
          variant="quiet"
          isFlush
          aria-label={`${SPEAKER_COPY.nameLabel}: ${label}`}
          disabled={isSaving}
          onClick={() => setIsPicking(!isPicking)}
        >
          {label}
        </Button>
        {previousName === null && undo === null ? (
          <span className="text-meta text-faint-foreground">{SPEAKER_COPY.automatic}</span>
        ) : null}
        {undo === null ? null : (
          <Button size="xs" variant="quiet" isBusy={isSaving} onClick={() => void revert()}>
            {SPEAKER_COPY.undo}
          </Button>
        )}
      </span>
      {isPicking ? (
        <SpeakerPicker
          invitees={invitees}
          onPick={(name) => void pick({ name })}
          onCancel={() => setIsPicking(false)}
        />
      ) : null}
      <FieldError id={`speaker-${speakerKey}-error`} error={problem} />
    </span>
  );
};
