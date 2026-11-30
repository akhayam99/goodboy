import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { focusWindow, MAIN_WINDOW_LABEL } from '../../workspace/window';

type Params = {
  readonly meetingKey: string;
};

export const openChipMeeting = async ({ meetingKey }: Params): Promise<void> => {
  await focusWindow(MAIN_WINDOW_LABEL);
  await useAppStore
    .getState()
    .viewMeeting({ meetingId: brandId<MeetingId>({ value: meetingKey }) });
};
