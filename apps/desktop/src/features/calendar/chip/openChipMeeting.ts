import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { focusWindow, MAIN_WINDOW_LABEL } from '../../workspace/window';

type Params = {
  readonly meetingKey: string;
};

export const openChipMeeting = async ({ meetingKey }: Params): Promise<void> => {
  await focusWindow(MAIN_WINDOW_LABEL);
  const { appStudio, navigate, openMeetingDrawer } = useAppStore.getState();
  if (appStudio?.kind !== 'calendar') {
    navigate({ studio: { kind: 'calendar' } });
  }
  await openMeetingDrawer({
    meetingId: brandId<MeetingId>({ value: meetingKey }),
    tab: 'transcript',
    fromEventId: null,
  });
};
