import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { focusWindow, MAIN_WINDOW_LABEL } from '../../workspace/window';

type Params = {
  readonly meetingKey: string;
  readonly now: number;
};

export const openChipMeeting = async ({ meetingKey, now }: Params): Promise<void> => {
  await focusWindow(MAIN_WINDOW_LABEL);
  await useAppStore
    .getState()
    .viewMeeting({ meetingId: brandId<MeetingId>({ value: meetingKey }), now });
};
