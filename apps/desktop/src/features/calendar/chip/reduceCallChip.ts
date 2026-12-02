import type { ChipCall, ChipEffect, ChipInput, ChipState } from './callChipTypes';

const SNOOZE_MS = 5 * 60_000;
const JOIN_LEAD_MS = 5 * 60_000;

type Params = {
  readonly state: ChipState;
  readonly input: ChipInput;
  readonly now: number;
};

type Reduced = Readonly<{
  state: ChipState;
  effects: ReadonlyArray<ChipEffect>;
}>;

type StateParams = {
  readonly state: ChipState;
};

type InCallParams = StateParams & {
  readonly call: ChipCall;
};

type JoinedParams = InCallParams & {
  readonly now: number;
};

const HIDDEN: ChipState = { kind: 'hidden' };

const stay = ({ state }: StateParams): Reduced => ({ state, effects: [] });

type DetectedParams = JoinedParams & {
  readonly app: string;
};

const isInCallWith = ({ state, call }: InCallParams): boolean =>
  (state.kind === 'in-call' || state.kind === 'after' || state.kind === 'offered') &&
  state.call.id === call.id;

const OFFER_REPLACES: ReadonlySet<ChipState['kind']> = new Set([
  'soon',
  'countdown',
  'check-link',
  'snoozed',
]);

const isQuietAdHoc = ({ state, call }: InCallParams): boolean =>
  state.kind === 'in-call' && state.call.link === null && state.call.id !== call.id;

const isJoinedUnasked = ({ state, call }: InCallParams): boolean =>
  state.kind === 'in-call' &&
  state.call.id === call.id &&
  state.call.link !== null &&
  state.isOfferAnswered !== true;

const offerOf = ({ state, call, now, app }: DetectedParams): Reduced => {
  const isFree =
    state.kind === 'hidden' ||
    isQuietAdHoc({ state, call }) ||
    isJoinedUnasked({ state, call }) ||
    (OFFER_REPLACES.has(state.kind) && 'call' in state && state.call.id === call.id);
  if (!isFree) {
    return stay({ state });
  }
  return stay({ state: { kind: 'offered', call, app, offeredAt: now } });
};

type LeaveParams = Pick<JoinedParams, 'state' | 'now'> & {
  readonly isDeclined: boolean;
  readonly isAnswered: boolean;
};

const leaveOffer = ({ state, now, isDeclined, isAnswered }: LeaveParams): Reduced => {
  if (state.kind !== 'offered') {
    return stay({ state });
  }
  const { call } = state;
  const quiet: ReadonlyArray<ChipEffect> =
    call.link === null || !isAnswered ? [] : [{ kind: 'quiet', eventId: call.id, until: call.end }];
  const declined: ReadonlyArray<ChipEffect> = isDeclined
    ? [{ kind: 'declined', call, at: now }]
    : [];
  return {
    state: { kind: 'in-call', call, joinedAt: state.offeredAt, isOfferAnswered: true },
    effects: [...quiet, ...declined],
  };
};

const enterCall = ({ state, call, now }: JoinedParams): Reduced => {
  const isOutsideCall = call.start - now > JOIN_LEAD_MS || now >= call.end;
  if (isOutsideCall || (state.kind === 'in-call' && state.call.id === call.id)) {
    return stay({ state });
  }
  return {
    state: { kind: 'in-call', call, joinedAt: now },
    effects: [{ kind: 'quiet', eventId: call.id, until: call.end }],
  };
};

export const reduceCallChip = ({ state, input, now }: Params): Reduced => {
  if (input.kind === 'alert') {
    if (input.moment === 'ended' || now >= input.call.end) {
      return stay({ state });
    }
    if (isInCallWith({ state, call: input.call })) {
      return stay({ state });
    }
    if (input.moment === 'five-minutes') {
      return stay({ state: { kind: 'soon', call: input.call } });
    }
    return stay({ state: { kind: 'countdown', call: input.call } });
  }
  if (input.kind === 'ended') {
    if (state.kind === 'hidden' || state.call.id !== input.call.id) {
      return stay({ state });
    }
    if (state.kind !== 'in-call' || input.held.length === 0) {
      return stay({ state: HIDDEN });
    }
    return stay({
      state: { kind: 'after', call: state.call, joinedAt: state.joinedAt, held: input.held },
    });
  }
  if (input.kind === 'joined') {
    return enterCall({ state, call: input.call, now });
  }
  if (input.kind === 'detected') {
    return offerOf({ state, call: input.call, now, app: input.app });
  }
  if (input.kind === 'hide') {
    return stay({ state: HIDDEN });
  }
  if (input.kind === 'not-now') {
    return leaveOffer({ state, now, isDeclined: true, isAnswered: true });
  }
  if (input.kind === 'accepted' || input.kind === 'lapsed') {
    const isTarget = state.kind === 'offered' && state.call.id === input.callId;
    return isTarget
      ? leaveOffer({ state, now, isDeclined: false, isAnswered: input.kind === 'accepted' })
      : stay({ state });
  }
  if (state.kind === 'hidden' || state.kind === 'after') {
    return stay({ state });
  }
  const { call } = state;
  if (input.kind === 'return') {
    if ((state.kind !== 'in-call' && state.kind !== 'offered') || call.link === null) {
      return stay({ state });
    }
    return { state, effects: [{ kind: 'open-link', call }] };
  }
  if (state.kind === 'in-call' || state.kind === 'offered') {
    return stay({ state });
  }
  if (input.kind === 'snooze') {
    return { state, effects: [{ kind: 'snooze', eventId: call.id, at: now + SNOOZE_MS }] };
  }
  if (input.kind === 'snoozed') {
    if (input.eventId !== call.id) {
      return stay({ state });
    }
    return stay({ state: { kind: 'snoozed', call, until: input.until } });
  }
  if (call.isLinkTrusted || state.kind === 'check-link') {
    return { state, effects: [{ kind: 'open-link', call }] };
  }
  return stay({ state: { kind: 'check-link', call } });
};
