import { useState } from 'react';
import {
  ICON_SIZE,
  InlineConfirm,
  PaneShell,
  SegmentedTabs,
  type SegmentedTabOption,
} from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import type { MeetingId, MeetingTranscriptLine } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { NAMES } from '../../../shared/utils/names';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { ModelStatusLine } from '../../transcribe/ModelStatusLine';
import { deleteForGoodConfirmOf } from '../copy/deleteForGoodConfirmOf';
import { useMeetingPageRefresh } from '../hooks/useMeetingPageRefresh';
import { usePrepareReport } from '../hooks/usePrepareReport';
import { MeetingActions } from './MeetingActions';
import { MeetingBody, type MeetingTab } from './MeetingBody';
import { MeetingDeleted } from './MeetingDeleted';

type Props = {
  readonly meetingId: MeetingId;
};

const TABS: ReadonlyArray<SegmentedTabOption<MeetingTab>> = [
  { value: 'notes', label: 'Notes' },
  { value: 'transcript', label: 'Transcript' },
  { value: 'report', label: 'Report' },
];

const NO_LINES: ReadonlyArray<MeetingTranscriptLine> = [];

export const MeetingPage = ({ meetingId }: Props) => {
  useMeetingPageRefresh({ meetingId });
  const [tab, setTab] = useState<MeetingTab>('notes');
  const [isConfirming, setIsConfirming] = useState(false);
  const page = useAppStore((state) => state.meetingPage);
  const deleteMeetingForGood = useAppStore((state) => state.deleteMeetingForGood);
  const detail = page?.meetingId === meetingId && page.status === 'ready' ? page.detail : null;
  const isDeleted = page?.meetingId === meetingId && page.status === 'deleted';
  const prepare = usePrepareReport({ meetingId, lines: detail?.lines ?? NO_LINES });
  const meeting = detail?.state.meeting ?? null;
  const title = meeting === null ? NAMES.meetings : meeting.titleSnapshot;
  const subtitle =
    meeting === null
      ? undefined
      : joinFacts({
          facts: [
            formatDateTime({ at: meeting.startAt }),
            detail?.state.transcriptMinutes === null
              ? null
              : `${detail?.state.transcriptMinutes ?? 0} min transcript`,
          ],
        });
  const confirm = deleteForGoodConfirmOf({ minutes: detail?.state.transcriptMinutes ?? 0 });

  return (
    <StudioDetail>
      <PaneShell
        page="calendarMeeting"
        title={title}
        meta={subtitle}
        actions={
          detail === null ? undefined : (
            <MeetingActions
              detail={detail}
              prepare={prepare}
              isConfirming={isConfirming}
              onDelete={() => setIsConfirming(true)}
            />
          )
        }
      >
        <div data-meeting-page={meetingId} className="flex min-w-0 flex-col gap-4">
          <ModelStatusLine variant="meeting" />
          {isDeleted ? <MeetingDeleted /> : null}
          {detail === null ? null : (
            <>
              {isConfirming ? (
                <InlineConfirm
                  role="danger"
                  icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
                  title={confirm.title}
                  description={confirm.line}
                  confirmLabel={confirm.confirmLabel}
                  cancelLabel={confirm.cancelLabel}
                  onConfirm={async () => {
                    await deleteMeetingForGood({ meetingId });
                  }}
                  onCancel={() => setIsConfirming(false)}
                />
              ) : null}
              <SegmentedTabs
                size="sm"
                variant="underline"
                ariaLabel="Meeting"
                value={tab}
                options={TABS}
                onChange={setTab}
              />
              <MeetingBody tab={tab} detail={detail} prepare={prepare} />
            </>
          )}
        </div>
      </PaneShell>
    </StudioDetail>
  );
};
