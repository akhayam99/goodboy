import { callNoticeExpiryOf } from './callNoticeExpiryOf';
import type { CallNotice, CallNoticeInput } from './callNoticeTypes';

type Params = {
  readonly notices: ReadonlyArray<CallNotice>;
  readonly input: CallNoticeInput;
};

type UpsertParams = Pick<Params, 'notices'> & {
  readonly next: CallNotice;
};

const upserted = ({ notices, next }: UpsertParams): ReadonlyArray<CallNotice> => {
  const isHeld = notices.some((notice) => notice.call.id === next.call.id);
  if (!isHeld) {
    return [...notices, next];
  }
  return notices.map((notice) => (notice.call.id === next.call.id ? next : notice));
};

export const reduceCallNotices = ({ notices, input }: Params): ReadonlyArray<CallNotice> => {
  if (input.kind === 'alert') {
    if (input.moment === 'ended') {
      return notices.filter((notice) => notice.call.id !== input.call.id);
    }
    const phase = input.moment === 'five-minutes' ? 'soon' : 'countdown';
    return upserted({ notices, next: { call: input.call, phase } });
  }
  if (input.kind === 'check') {
    return notices.map((notice) =>
      notice.call.id === input.callId ? { ...notice, phase: 'check-link' as const } : notice,
    );
  }
  if (input.kind === 'drop') {
    return notices.filter((notice) => notice.call.id !== input.callId);
  }
  if (input.kind === 'expire') {
    return notices.filter(
      (notice) => input.now < callNoticeExpiryOf({ call: notice.call, phase: notice.phase }),
    );
  }
  const fresh = new Map(input.calls.map((call) => [call.id, call]));
  return notices.filter((notice) => {
    const call = fresh.get(notice.call.id);
    return call !== undefined && call.start === notice.call.start && call.end === notice.call.end;
  });
};
