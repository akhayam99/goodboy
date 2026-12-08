import { PageTabs, type PageTabOption } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { ModelStatusLine } from '../../transcribe/ModelStatusLine';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import type { MeetingTab } from '../meetingTab';
import { MeetingBody } from './MeetingBody';
import { MeetingDeleted } from './MeetingDeleted';

type Props = {
  readonly meetingId: MeetingId;
  readonly detail: MeetingPageDetail | null;
  readonly isDeleted: boolean;
  readonly prepare: PrepareReportView;
  readonly tab: MeetingTab;
  readonly onTab: (tab: MeetingTab) => void;
};

const TABS: ReadonlyArray<PageTabOption<MeetingTab>> = [
  { value: 'notes', label: 'Notes' },
  { value: 'transcript', label: 'Transcript' },
  { value: 'report', label: 'Report' },
];

export const MeetingPanel = ({ meetingId, detail, isDeleted, prepare, tab, onTab }: Props) => (
  <div data-meeting-page={meetingId} className="flex min-w-0 flex-col gap-default">
    <ModelStatusLine />
    {isDeleted ? <MeetingDeleted meetingId={meetingId} /> : null}
    {detail === null ? null : (
      <>
        <PageTabs ariaLabel="Meeting" value={tab} options={TABS} onChange={onTab} />
        <MeetingBody tab={tab} detail={detail} prepare={prepare} />
      </>
    )}
  </div>
);
