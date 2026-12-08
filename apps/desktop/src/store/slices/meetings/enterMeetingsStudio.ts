import type { MeetingId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { studioKey, type StudioPlace } from '../navigation/studio';

type Params = Pick<SliceDeps, 'get'> & {
  readonly meetingId: MeetingId | null;
};

export const enterMeetingsStudio = ({ get, meetingId }: Params): void => {
  const studio: StudioPlace = { kind: 'calendarMeeting', meetingId };
  const shown = get().appStudio;
  if (shown !== null && studioKey({ studio: shown }) === studioKey({ studio })) {
    return;
  }
  get().navigate({ studio });
};
