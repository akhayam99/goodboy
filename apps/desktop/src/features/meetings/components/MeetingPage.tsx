import { useState } from 'react';
import { PaneShell, SegmentedTabs, type SegmentedTabOption } from '@goodboy/ui';
import type { MeetingId, MeetingTranscriptLine } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { NAMES } from '../../../shared/utils/names';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { isWindows } from '../../../shared/platform/isWindows';
import { ModelStatusLine } from '../../transcribe/ModelStatusLine';
import { useMeetingPageRefresh } from '../hooks/useMeetingPageRefresh';
import { usePrepareReport } from '../hooks/usePrepareReport';
import { MeetingActions } from './MeetingActions';
import { MeetingLiveBar } from './MeetingLiveBar';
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
  const page = useAppStore((state) => state.meetingPage);
  const deleteMeetingWithUndo = useAppStore((state) => state.deleteMeetingWithUndo);
  const detail = page?.meetingId === meetingId && page.status === 'ready' ? page.detail : null;
  const isDeleted = page?.meetingId === meetingId && page.status === 'deleted';
  const prepare = usePrepareReport({
    meetingId,
    lines: detail?.lines ?? NO_LINES,
    report: detail?.report ?? null,
  });
  const meeting = detail?.state.meeting ?? null;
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
  const minutes = detail?.state.transcriptMinutes ?? 0;

  if (meeting === null && !isDeleted) {
    return (
      <StudioDetail>
        <PlaceSkeleton shape="prose" page="calendarMeeting" label="Loading the meeting" />
      </StudioDetail>
    );
  }

  return (
    <StudioDetail>
      <PaneShell
        page="calendarMeeting"
        title={meeting?.titleSnapshot ?? NAMES.meetings}
        meta={subtitle}
        toolbar={detail === null ? undefined : <MeetingLiveBar detail={detail} prepare={prepare} />}
        actions={
          detail === null ? undefined : (
            <MeetingActions
              detail={detail}
              onDelete={() => void deleteMeetingWithUndo({ meetingId, minutes })}
            />
          )
        }
      >
        <div data-meeting-page={meetingId} className="flex min-w-0 flex-col gap-4">
          {isWindows() ? null : <ModelStatusLine />}
          {isDeleted ? <MeetingDeleted meetingId={meetingId} /> : null}
          {detail === null ? null : (
            <>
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
