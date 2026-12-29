import { useState } from 'react';
import { Button, FieldRow, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../../store';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { deleteForGoodConfirmOf } from '../../../../meetings/copy/deleteForGoodConfirmOf';
import { isOffered } from '../../../../../shared/platform/isOffered';
import { computerWord } from '../../../../../shared/platform/computerWord';

const DELETE_ALL_TITLE = 'Delete every transcript for good?';

export const MeetingsTranscriptsRow = () => {
  const list = useAppStore((state) => state.meetingsList);
  const deleteAllMeetingTranscripts = useAppStore((state) => state.deleteAllMeetingTranscripts);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
  const transcripts = (list ?? []).filter((state) => state.transcriptMinutes !== null);
  const transcriptCount = transcripts.length;
  const totalMinutes = transcripts.reduce((sum, state) => sum + (state.transcriptMinutes ?? 0), 0);
  const confirmAll = deleteForGoodConfirmOf({ minutes: totalMinutes });
  const help =
    transcriptCount === 0
      ? 'No transcripts yet.'
      : `${countNoun({ count: transcriptCount, one: 'transcript' })}, ${totalMinutes} min, on this ${computerWord()}.`;

  if (list === null || (transcriptCount === 0 && !isOffered({ thing: 'transcripts' }))) {
    return null;
  }

  return (
    <>
      <FieldRow label="Transcripts" help={help}>
        {transcriptCount > 0 && !isConfirmingAll ? (
          <Button
            size="sm"
            variant="secondary"
            intent="destructive"
            onClick={() => setIsConfirmingAll(true)}
          >
            Delete all
          </Button>
        ) : null}
      </FieldRow>
      {isConfirmingAll ? (
        <InlineConfirm
          role="danger"
          icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
          title={DELETE_ALL_TITLE}
          description={confirmAll.line}
          confirmLabel={confirmAll.confirmLabel}
          cancelLabel={confirmAll.cancelLabel}
          onConfirm={async () => {
            await deleteAllMeetingTranscripts();
            setIsConfirmingAll(false);
          }}
          onCancel={() => setIsConfirmingAll(false)}
        />
      ) : null}
    </>
  );
};
