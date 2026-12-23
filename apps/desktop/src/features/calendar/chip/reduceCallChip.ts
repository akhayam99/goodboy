import type { ChipCall, ChipEffect, ChipInput, ChipState } from './callChipTypes';

const JOIN_LEAD_MS = 5 * 60_000;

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
  call.link === null ? [] : [{ kind: 'quiet', eventId: call.id, until: call.end }];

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
  return stay({ state: { kind: 'offered', call, app, offeredAt: now } });
};

const enterCall = ({ state, call, answered, now }: JoinedParams): Reduced => {
  const isOutsideCall = call.start - now > JOIN_LEAD_MS || now >= call.end;
  if (isOutsideCall) {
    return stay({ state });
  }
  const effects = quietOf({ call });
  const isKept =
    answered.includes(call.id) ||
    (state.kind === 'offered' && isAbout({ state, call })) ||
    (state.kind !== 'hidden' && !isAbout({ state, call }));
  if (isKept) {
    return { state, effects };
  }
  return { state: { kind: 'offered', call, app: null, offeredAt: now }, effects };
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
    const isOffered = state.kind === 'offered' && isAbout({ state, call: input.call });
    if (isOver || isOffered || answered.includes(input.call.id)) {
      return stay({ state });
    }
    const kind = input.moment === 'five-minutes' ? 'soon' : 'countdown';
    return stay({ state: { kind, call: input.call } });
  }
  if (input.kind === 'ended') {
    return isAbout({ state, call: input.call }) ? stay({ state: HIDDEN }) : stay({ state });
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
    const isTarget = state.kind !== 'hidden' && state.call.id === input.callId;
    return isTarget ? leaveCall({ state, now, isDeclined: false, isQuiet: true }) : stay({ state });
  }
  if (input.kind === 'lapsed') {
    const isTarget = state.kind === 'offered' && state.call.id === input.callId;
    return isTarget
      ? leaveCall({ state, now, isDeclined: false, isQuiet: false })
      : stay({ state });
  }
  if (state.kind === 'hidden' || state.kind === 'offered') {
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
