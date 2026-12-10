import { formatClock } from '../../../shared/utils/time/formatClock';
import type { CallNotice } from './callNoticeTypes';

type Params = {
  readonly notice: CallNotice;
};

export const calendarAnnounceOf = ({ notice }: Params): string => {
  const { call, phase } = notice;
  if (phase === 'countdown') {
    return `${call.title} starts in one minute`;
  }
  if (phase === 'check-link') {
    return `${call.title}: check the link before you open it`;
  }
  return `${call.title} starts at ${formatClock({ at: call.start })}`;
};
