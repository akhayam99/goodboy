import { linkHostOf } from '../linkHostOf';
import type { CallNotice } from './callNoticeTypes';
import { chipTimeOf } from './chipTimeOf';

export type CalendarNoticeLines = Readonly<{
  key: string;
  at: number;
  title: string;
  message: string;
  canJoin: boolean;
  isLinkCheck: boolean;
}>;

type Params = {
  readonly notice: CallNotice;
  readonly now: number;
};

export const calendarNoticeOf = ({ notice, now }: Params): CalendarNoticeLines => {
  const { call, phase } = notice;
  const isLinkCheck = phase === 'check-link' && call.link !== null;
  const host = call.link === null ? '' : (linkHostOf({ link: call.link }) ?? call.link);
  return {
    key: `meeting:${call.id}`,
    at: call.start,
    title: call.title,
    message: isLinkCheck ? host : chipTimeOf({ time: { kind: 'start', start: call.start }, now }),
    canJoin: call.link !== null,
    isLinkCheck,
  };
};
