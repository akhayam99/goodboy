import { SectionLabel } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { ModelStatusLine } from '../../transcribe/ModelStatusLine';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { MeetingDeleted } from './MeetingDeleted';
import { MeetingMerge } from './MeetingMerge';
import { MeetingNotes } from './MeetingNotes';
import { MeetingTranscript } from './MeetingTranscript';
import { ReportRail } from './ReportRail';
import { speakerInviteesOf } from './transcript/speakerInviteesOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly detail: MeetingPageDetail | null;
  readonly isDeleted: boolean;
  readonly prepare: PrepareReportView;
};

export const MeetingPanel = ({ meetingId, detail, isDeleted, prepare }: Props) => {
  const events = useAppStore((state) => state.calendarDay?.events);
  return (
    <div data-meeting-page={meetingId} className="flex min-w-0 flex-col gap-section">
      <ModelStatusLine />
      {isDeleted ? <MeetingDeleted meetingId={meetingId} /> : null}
      {detail === null ? null : (
        <>
          <MeetingMerge meetingId={meetingId} />
          <div className="flex min-w-0 flex-col gap-section @[960px]:grid @[960px]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] @[960px]:items-start">
            <div className="flex min-w-0 flex-col @[960px]:col-start-2 @[960px]:row-start-1">
              <ReportRail detail={detail} prepare={prepare} />
            </div>
            <div className="flex min-w-0 flex-col gap-section @[960px]:col-start-1 @[960px]:row-start-1">
              <section className="flex min-w-0 flex-col gap-default">
                <SectionLabel label="Notes" headingLevel={2} />
                <MeetingNotes meetingId={meetingId} notes={detail.notes} />
              </section>
              <section className="flex min-w-0 flex-col gap-default">
                <SectionLabel label="Transcript" headingLevel={2} />
                <MeetingTranscript
                  meeting={detail.state.meeting}
                  lines={detail.lines}
                  speakers={detail.speakers}
                  captures={detail.captures}
                  invitees={speakerInviteesOf({
                    events: events ?? [],
                    meeting: detail.state.meeting,
                  })}
                />
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
