import { brandId, type MeetingId } from '@goodboy/types';
import { handleValueOf } from '../../../handleValueOf';
import type { PrivateLookParams } from '../privateLookTypes';
import { MEETING_ARG_KIND } from './meetingArgKind';

type Params = Pick<PrivateLookParams, 'args' | 'handles'>;

export const meetingArgOf = ({ args, handles }: Params): MeetingId | null => {
  const value = handleValueOf({ args, name: 'meeting', handles, kind: MEETING_ARG_KIND });
  return typeof value === 'string' ? brandId<MeetingId>({ value }) : null;
};
