import type { SliceDeps } from '../../slice-types';

type Params = Pick<SliceDeps, 'get'>;

export const enterMeetingsStudio = ({ get }: Params): void => {
  if (get().appStudio?.kind === 'calendarMeeting') {
    return;
  }
  get().openStudio({ studio: { kind: 'calendarMeeting' } });
};
