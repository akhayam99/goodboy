import { useEffect, useState } from 'react';
import { Band, Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { deleteForGoodConfirmOf } from '../../../meetings/copy/deleteForGoodConfirmOf';
import { MeetingsModelSlot } from './MeetingsModelSlot';

const DELETE_ALL_TITLE = 'Delete every transcript for good?';

export const MeetingsBand = () => {
  const list = useAppStore((state) => state.meetingsList);
  const facts = useAppStore((state) => state.meetingsFacts);
  const loadMeetings = useAppStore((state) => state.loadMeetings);
  const deleteAllMeetingTranscripts = useAppStore((state) => state.deleteAllMeetingTranscripts);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
  const totalMinutes = (list ?? []).reduce((sum, state) => sum + (state.transcriptMinutes ?? 0), 0);
  const transcriptCount = facts.filter((fact) => fact.segmentCount > 0).length;
  const confirmAll = deleteForGoodConfirmOf({ minutes: totalMinutes });

  useEffect(() => {
    void loadMeetings();
  }, [loadMeetings]);

  return (
    <Band inset="content" label="Meetings" headingLevel={2}>
      <div className="flex flex-col gap-3">
        <MeetingsModelSlot />
        {transcriptCount > 0 && !isConfirmingAll ? (
          <Button
            size="sm"
            variant="ghost-danger"
            intent="destructive"
            className="self-start"
            onClick={() => setIsConfirmingAll(true)}
          >
            Delete all transcripts
          </Button>
        ) : null}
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
      </div>
    </Band>
  );
};
