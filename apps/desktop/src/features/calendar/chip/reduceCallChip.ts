import type { ChipCall, ChipEffect, ChipInput, ChipReminder, ChipState } from './callChipTypes';
import { CHIP_LEAVE_MS } from './chipLeaveOf';
import { isAdHocMeetingOf } from './isAdHocMeetingOf';

const JOIN_LEAD_MS = 5 * 60_000;
const COUNTDOWN_LEAD_MS = 60_000;

type Params = {
  readonly state: ChipState;
  readonly input: ChipInput;
  readonly answered: ReadonlyArray<string>;
  readonly now: number;
};

type Reduced = Readonly<{
  state: ChipState;
  effects: ReadonlyArray<ChipEffect>;
}>;

type StateParams = {
  readonly state: ChipState;
};

type CallParams = StateParams & {
  readonly call: ChipCall;
};

type JoinedParams = CallParams & {
  readonly answered: ReadonlyArray<string>;
  readonly now: number;
};

type DetectedParams = JoinedParams & {
  readonly app: string;
};

type OfferedParams = {
  readonly state: Extract<ChipState, { kind: 'offered' }>;
  readonly now: number;
};

type LeaveParams = StateParams & {
  readonly now: number;
  readonly isDeclined: boolean;
  readonly isQuiet: boolean;
};

const HIDDEN: ChipState = { kind: 'hidden' };

const stay = ({ state }: StateParams): Reduced => ({ state, effects: [] });

const isAbout = ({ state, call }: CallParams): boolean =>
  state.kind !== 'hidden' && state.call.id === call.id;

const quietOf = ({ call }: Pick<CallParams, 'call'>): ReadonlyArray<ChipEffect> =>
  isAdHocMeetingOf({ meeting: call.key })
    ? []
    : [{ kind: 'quiet', eventId: call.id, until: call.end }];

const reminderAt = ({ call, now }: Pick<JoinedParams, 'call' | 'now'>): ChipReminder =>
  now >= call.start - COUNTDOWN_LEAD_MS ? 'countdown' : 'soon';

const isHeardOnly = ({ state }: Pick<OfferedParams, 'state'>): boolean =>
  state.app !== null && !state.isJoined && !isAdHocMeetingOf({ meeting: state.call.key });

const backToReminder = ({ state, now }: OfferedParams): Reduced => {
  const { call, reminder } = state;
  const isGone =
    reminder === null ||
    now >= call.end ||
    (reminder === 'countdown' && now >= call.start + CHIP_LEAVE_MS);
  return stay({ state: isGone ? HIDDEN : { kind: reminder, call } });
};

const offerOf = ({ state, call, answered, now, app }: DetectedParams): Reduced => {
  if (answered.includes(call.id)) {
    return stay({ state });
  }
  if (state.kind !== 'hidden' && !isAbout({ state, call })) {
    return stay({ state });
  }
  if (state.kind === 'offered' && state.app !== null) {
    return stay({ state });
  }
  if (state.kind === 'offered') {
    return stay({ state: { ...state, app, offeredAt: now } });
  }
  const shown = state.kind === 'check-link' ? reminderAt({ call, now }) : state.kind;
  const reminder = shown === 'hidden' ? null : shown;
  return stay({
    state: { kind: 'offered', call, app, offeredAt: now, isJoined: false, reminder },
  });
};

const enterCall = ({ state, call, answered, now }: JoinedParams): Reduced => {
  const isOutsideCall = call.start - now > JOIN_LEAD_MS || now >= call.end;
  if (isOutsideCall) {
    return stay({ state });
  }
  const effects = quietOf({ call });
  if (state.kind === 'offered' && isAbout({ state, call })) {
    return { state: state.isJoined ? state : { ...state, isJoined: true }, effects };
  }
  const isKept =
    answered.includes(call.id) || (state.kind !== 'hidden' && !isAbout({ state, call }));
  if (isKept) {
    return { state, effects };
  }
  return {
    state: { kind: 'offered', call, app: null, offeredAt: now, isJoined: true, reminder: null },
    effects,
  };
};

const leaveCall = ({ state, now, isDeclined, isQuiet }: LeaveParams): Reduced => {
  if (state.kind === 'hidden') {
    return stay({ state });
  }
  const { call } = state;
  return {
    state: HIDDEN,
    effects: [
      ...(isQuiet ? quietOf({ call }) : []),
      { kind: 'answered', call, at: now, isDeclined },
    ],
  };
};

export const reduceCallChip = ({ state, input, answered, now }: Params): Reduced => {
  if (input.kind === 'alert') {
    const isOver = input.moment === 'ended' || now >= input.call.end;
    if (isOver || answered.includes(input.call.id)) {
      return stay({ state });
    }
    const kind = input.moment === 'five-minutes' ? 'soon' : 'countdown';
    if (state.kind === 'offered' && isAbout({ state, call: input.call })) {
      return stay({ state: { ...state, reminder: kind } });
    }
    return stay({ state: { kind, call: input.call } });
  }
  if (input.kind === 'ended') {
    if (!isAbout({ state, call: input.call })) {
      return stay({ state });
    }
    if (state.kind === 'offered' && isHeardOnly({ state })) {
      return backToReminder({ state, now });
    }
    return stay({ state: HIDDEN });
  }
  if (input.kind === 'joined') {
    return enterCall({ state, call: input.call, answered, now });
  }
  if (input.kind === 'detected') {
    return offerOf({ state, call: input.call, answered, now, app: input.app });
  }
  if (input.kind === 'hide') {
    if (state.kind !== 'offered') {
      return stay({ state: HIDDEN });
    }
    return leaveCall({ state, now, isDeclined: true, isQuiet: false });
  }
  if (input.kind === 'accepted') {
    const { call } = input;
    if (isAbout({ state, call })) {
      return leaveCall({ state, now, isDeclined: false, isQuiet: true });
    }
    return {
      state,
      effects: [...quietOf({ call }), { kind: 'answered', call, at: now, isDeclined: false }],
    };
  }
  if (input.kind === 'lapsed') {
    if (state.kind !== 'offered' || state.call.id !== input.callId) {
      return stay({ state });
    }
    if (isHeardOnly({ state })) {
      return backToReminder({ state, now });
    }
    return leaveCall({ state, now, isDeclined: false, isQuiet: false });
  }
  if (state.kind === 'hidden' || (state.kind === 'offered' && !isHeardOnly({ state }))) {
    return stay({ state });
  }
  const { call } = state;
  if (call.link === null) {
    return stay({ state });
  }
  if (call.isLinkTrusted || state.kind === 'check-link') {
    return { state, effects: [{ kind: 'open-link', call }] };
  }
  return stay({ state: { kind: 'check-link', call } });
};
