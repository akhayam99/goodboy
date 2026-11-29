import { useState } from 'react';
import { Button, ICON_SIZE, SegmentedTabs, type SegmentedTabOption } from '@goodboy/ui';
import { ChevronLeft } from '@goodboy/ui/icons';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { useElementWidth } from '../../../shared/hooks/useElementWidth';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { useMeetingPageRefresh } from '../hooks/useMeetingPageRefresh';
import { isMeetingStackedOf, MEETING_SIDE_PX } from '../meetingLayoutOf';
import { MeetingBody, type MeetingTab } from './MeetingBody';
import { MeetingDeleted } from './MeetingDeleted';
import { MeetingSide } from './MeetingSide';

type Props = {
  readonly meetingId: MeetingId;
};

const TABS: ReadonlyArray<SegmentedTabOption<MeetingTab>> = [
  { value: 'notes', label: 'Notes' },
  { value: 'transcript', label: 'Transcript' },
  { value: 'report', label: 'Report' },
];

export const MeetingPage = ({ meetingId }: Props) => {
  useMeetingPageRefresh({ meetingId });
  const [tab, setTab] = useState<MeetingTab>('notes');
  const page = useAppStore((state) => state.meetingPage);
  const openMeetings = useAppStore((state) => state.openMeetings);
  const closeMeetings = useAppStore((state) => state.closeMeetings);
  const { ref, width } = useElementWidth();
  const isStacked = isMeetingStackedOf({ width });
  const detail = page?.meetingId === meetingId && page.status === 'ready' ? page.detail : null;
  const isDeleted = page?.meetingId === meetingId && page.status === 'deleted';
  const meeting = detail?.state.meeting ?? null;

  return (
    <div
      ref={ref}
      data-meeting-page={meetingId}
      data-layout={isStacked ? 'stacked' : 'side'}
      className="flex min-w-0 flex-col gap-4"
    >
      <header className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-1">
          <Button size="xs" variant="quiet" onClick={closeMeetings}>
            <ChevronLeft size={ICON_SIZE.control} aria-hidden />
            Calendar
          </Button>
          <Button size="xs" variant="quiet" onClick={openMeetings}>
            Meetings
          </Button>
        </div>
        {meeting === null ? null : (
          <>
            <h2 className="text-heading text-foreground">{meeting.titleSnapshot}</h2>
            <p className="text-meta text-muted-foreground">
              {joinFacts({
                facts: [
                  formatDateTime({ at: meeting.startAt }),
                  detail?.state.transcriptMinutes === null
                    ? null
                    : `${detail?.state.transcriptMinutes ?? 0} min transcript`,
                ],
              })}
            </p>
          </>
        )}
      </header>
      {isDeleted ? <MeetingDeleted /> : null}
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
          <div
            className="grid min-w-0 gap-6"
            style={{
              gridTemplateColumns: isStacked
                ? 'minmax(0, 1fr)'
                : `minmax(0, 1fr) ${MEETING_SIDE_PX}px`,
            }}
          >
            <MeetingBody tab={tab} detail={detail} />
            <MeetingSide detail={detail} />
          </div>
        </>
      )}
    </div>
  );
};
