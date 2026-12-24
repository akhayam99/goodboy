import type { MeetingRemovedLines } from '@goodboy/types';
import { meetingRecorderCommands } from '../../../features/meeting-recorder/meetingRecorderCommands';
import type { SliceDeps } from '../../slice-types';
import { refreshMeetings } from './refreshMeetings';

type Params = {
  readonly removed: MeetingRemovedLines;
};

export const restoreMeetingLines = ({ get }: SliceDeps) => {
  return async ({ removed }: Params): Promise<boolean> => {
    const isRestored = await meetingRecorderCommands.restoreLines({ removed });
    await refreshMeetings({ get });
    return isRestored;
  };
};
