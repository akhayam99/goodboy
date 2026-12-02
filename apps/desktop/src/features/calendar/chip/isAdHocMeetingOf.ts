import type { Meeting } from '@goodboy/types';
import { AD_HOC_UID_PREFIX } from './adHocUidPrefix';

type Params = {
  readonly meeting: Pick<Meeting, 'sourceId' | 'eventUid'>;
};

export const isAdHocMeetingOf = ({ meeting }: Params): boolean =>
  meeting.sourceId === null && meeting.eventUid.startsWith(AD_HOC_UID_PREFIX);
