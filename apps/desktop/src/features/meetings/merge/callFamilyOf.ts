import type { Meeting } from '@goodboy/types';
import { AD_HOC_UID_PREFIX } from '../../calendar/chip/adHocUidPrefix';

type Params = {
  readonly meeting: Pick<Meeting, 'sourceId' | 'eventUid'>;
};

export const callFamilyOf = ({ meeting }: Params): string | null => {
  if (meeting.sourceId !== null || !meeting.eventUid.startsWith(AD_HOC_UID_PREFIX)) {
    return null;
  }
  const family = meeting.eventUid.slice(AD_HOC_UID_PREFIX.length).split(':')[0];
  return family === undefined || family === '' ? null : family;
};
