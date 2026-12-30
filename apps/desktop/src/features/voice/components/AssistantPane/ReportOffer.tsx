import { lazy, Suspense } from 'react';
import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Props = { readonly meetingId: string };

const LazyPrepareReport = lazy(() =>
  import('../../../meetings/report/EventPrepareReport').then((module) => ({
    default: module.EventPrepareReport,
  })),
);

export const ReportOffer = ({ meetingId }: Props) => {
  const isTranscribing = useAppStore(
    (state) =>
      state.meetingsList?.find(({ meeting }) => meeting.id === meetingId)?.isTranscribing === true,
  );
  return isTranscribing ? null : (
    <Suspense fallback={null}>
      <LazyPrepareReport meetingId={brandId<MeetingId>({ value: meetingId })} isFilled={false} />
    </Suspense>
  );
};
