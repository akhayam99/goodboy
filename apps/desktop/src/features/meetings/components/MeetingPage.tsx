import { useState } from 'react';
import { PaneShell, ScrollFade, SegmentedTabs, type SegmentedTabOption } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { StudioDetail } from '../../../shared/components/StudioShell/StudioDetail';
import { useElementWidth } from '../../../shared/hooks/useElementWidth';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { NAMES } from '../../../shared/utils/names';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { ModelStatusLine } from '../../transcribe/ModelStatusLine';
import { useMeetingPageRefresh } from '../hooks/useMeetingPageRefresh';
import { isMeetingStackedOf, MEETING_SIDE_PX } from '../meetingLayoutOf';
import { wordCountOf } from '../transcriptOf';
import { MeetingAsk } from './MeetingAsk';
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
  const { ref, width } = useElementWidth();
  const isStacked = isMeetingStackedOf({ width });
  const detail = page?.meetingId === meetingId && page.status === 'ready' ? page.detail : null;
  const isDeleted = page?.meetingId === meetingId && page.status === 'deleted';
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

  return (
    <StudioDetail>
      <PaneShell page="calendarMeeting" scroll="self" title={title} meta={subtitle}>
        <ScrollFade className="min-h-0 flex-1" fadeSize={16}>
          <div
            ref={ref}
            data-meeting-page={meetingId}
            data-layout={isStacked ? 'stacked' : 'side'}
            className="flex min-w-0 flex-col gap-4 pb-6"
          >
            <ModelStatusLine variant="meeting" />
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
                {detail.state.transcriptMinutes === null ? null : (
                  <MeetingAsk
                    key={meetingId}
                    meetingId={meetingId}
                    canAskRead={detail.state.meeting.canAskRead}
                    words={wordCountOf({ lines: detail.lines })}
                  />
                )}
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
        </ScrollFade>
      </PaneShell>
    </StudioDetail>
  );
};
