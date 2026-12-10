import { callChipViewOf } from './callChipViewOf';
import type { CallNotice } from './callNoticeTypes';
import { chipLinesOf } from './chipLinesOf';

export type CalendarNoticeLines = Readonly<{
  key: string;
  at: number;
  title: string;
  message: string;
  context: string;
  canJoin: boolean;
  isLinkCheck: boolean;
}>;

type Params = {
  readonly notice: CallNotice;
  readonly now: number;
};

export const calendarNoticeOf = ({ notice, now }: Params): CalendarNoticeLines => {
  const { call, phase } = notice;
  const view = callChipViewOf({
    state: { kind: phase, call },
    waiting: [],
    heldCount: 0,
    canTranscribe: false,
    transcribe: null,
  });
  const lines = view === null ? null : chipLinesOf({ view, now });
  const base = { key: `meeting:${call.id}`, at: call.start, canJoin: call.link !== null };
  if (lines === null) {
    return { ...base, title: call.title, message: '', context: '', isLinkCheck: false };
  }
  if (phase === 'countdown') {
    return {
      ...base,
      title: lines.title,
      message: lines.clock ?? '',
      context: lines.sub,
      isLinkCheck: false,
    };
  }
  return {
    ...base,
    title: lines.title,
    message: lines.sub,
    context: '',
    isLinkCheck: phase === 'check-link',
  };
};
