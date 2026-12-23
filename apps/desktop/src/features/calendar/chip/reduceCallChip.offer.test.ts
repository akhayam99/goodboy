import { describe, expect, it } from 'vitest';
import type { ChipCall, ChipInput, ChipState } from './callChipTypes';
import { reduceCallChip } from './reduceCallChip';

const START = Date.UTC(2026, 11, 1, 14, 5);
const MINUTE = 60_000;

const HUDDLE: ChipCall = {
  id: 'adhoc:slack:1:1',
  title: 'Slack huddle, 14:05',
  start: START,
  end: START + 240 * MINUTE,
  key: { sourceId: null, eventUid: 'adhoc:slack:1:1', occurrenceDate: START },
  link: null,
  isLinkTrusted: false,
  people: [],
};

const SYNC: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: START - 10 * MINUTE,
  end: START + 20 * MINUTE,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: START - 10 * MINUTE },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const HIDDEN: ChipState = { kind: 'hidden' };
const OFFERED: ChipState = {
  kind: 'offered',
  call: HUDDLE,
  app: 'Slack',
  offeredAt: START,
  isJoined: false,
  reminder: null,
};
const MATCHED: ChipState = {
  kind: 'offered',
  call: SYNC,
  app: 'Chrome',
  offeredAt: START,
  isJoined: false,
  reminder: null,
};

type RunParams = {
  readonly state: ChipState;
  readonly input: ChipInput;
  readonly answered?: ReadonlyArray<string>;
  readonly now?: number;
};

const run = ({ state, input, answered = [], now = START }: RunParams) =>
  reduceCallChip({ state, input, answered, now });

describe('reduceCallChip, the offer', () => {
  it('offers a heard call once from a hidden chip and writes nothing', () => {
    const offered = run({ state: HIDDEN, input: { kind: 'detected', call: HUDDLE, app: 'Slack' } });

    expect(offered).toEqual({ state: OFFERED, effects: [] });
  });

  it('replaces the reminder of the same call, and leaves the card of another call alone', () => {
    for (const state of [
      { kind: 'soon', call: SYNC } satisfies ChipState,
      { kind: 'countdown', call: SYNC } satisfies ChipState,
      { kind: 'check-link', call: SYNC } satisfies ChipState,
    ]) {
      const matched = run({ state, input: { kind: 'detected', call: SYNC, app: 'Chrome' } });
      const reminder = state.kind === 'soon' ? 'soon' : 'countdown';
      expect(matched).toEqual({ state: { ...MATCHED, reminder }, effects: [] });
    }
    for (const state of [{ kind: 'countdown', call: SYNC } satisfies ChipState, MATCHED]) {
      const other = run({ state, input: { kind: 'detected', call: HUDDLE, app: 'Slack' } });
      expect(other.state).toBe(state);
    }
  });

  it('names the app on the offer once the call I opened is heard, and keeps it after', () => {
    const joined: ChipState = {
      kind: 'offered',
      call: SYNC,
      app: null,
      offeredAt: START,
      isJoined: true,
      reminder: null,
    };

    const heard = run({ state: joined, input: { kind: 'detected', call: SYNC, app: 'Chrome' } });
    expect(heard.state).toEqual({ ...MATCHED, isJoined: true });

    const again = run({ state: MATCHED, input: { kind: 'detected', call: SYNC, app: 'Zoom' } });
    expect(again.state).toBe(MATCHED);
  });

  it('does not offer again a call whose offer I already answered', () => {
    const heard = run({
      state: HIDDEN,
      input: { kind: 'detected', call: SYNC, app: 'Chrome' },
      answered: [SYNC.id],
    });

    expect(heard).toEqual({ state: HIDDEN, effects: [] });
  });

  it('hides a declined offer for the rest of the call, with no quiet hold', () => {
    for (const state of [OFFERED, MATCHED]) {
      const declined = run({ state, input: { kind: 'hide' } });
      expect(declined.state).toEqual(HIDDEN);
      expect(declined.effects).toEqual([
        { kind: 'answered', call: state.call, at: START, isDeclined: true },
      ]);
    }
  });

  it('hides an accepted offer only for the call that was accepted, and holds notices for the other', () => {
    const accepted = run({ state: OFFERED, input: { kind: 'accepted', call: HUDDLE } });
    expect(accepted).toEqual({
      state: HIDDEN,
      effects: [{ kind: 'answered', call: HUDDLE, at: START, isDeclined: false }],
    });

    const other = run({ state: OFFERED, input: { kind: 'accepted', call: SYNC } });
    expect(other.state).toBe(OFFERED);
    expect(other.effects).toEqual([
      { kind: 'quiet', eventId: SYNC.id, until: SYNC.end },
      { kind: 'answered', call: SYNC, at: START, isDeclined: false },
    ]);
  });

  it('holds notices for a matched call once the owner accepted it', () => {
    expect(run({ state: MATCHED, input: { kind: 'accepted', call: SYNC } }).effects).toEqual([
      { kind: 'quiet', eventId: SYNC.id, until: SYNC.end },
      { kind: 'answered', call: SYNC, at: START, isDeclined: false },
    ]);
  });

  it('accepts from the countdown card too, when Transcribe call is pressed before the call is heard', () => {
    const countdown: ChipState = { kind: 'countdown', call: SYNC };

    const accepted = run({ state: countdown, input: { kind: 'accepted', call: SYNC } });

    expect(accepted.state).toEqual(HIDDEN);
    expect(accepted.effects).toContainEqual({
      kind: 'answered',
      call: SYNC,
      at: START,
      isDeclined: false,
    });
  });

  it('hides an offer nobody answered, with no silence and no decline', () => {
    const lapsed = run({ state: OFFERED, input: { kind: 'lapsed', callId: HUDDLE.id } });

    expect(lapsed).toEqual({
      state: HIDDEN,
      effects: [{ kind: 'answered', call: HUDDLE, at: START, isDeclined: false }],
    });
  });

  it('ignores a lapse for another call and when nothing is offered', () => {
    expect(run({ state: OFFERED, input: { kind: 'lapsed', callId: 'adhoc:zoom:1:1' } }).state).toBe(
      OFFERED,
    );
    const countdown: ChipState = { kind: 'countdown', call: SYNC };
    expect(run({ state: countdown, input: { kind: 'lapsed', callId: SYNC.id } })).toEqual({
      state: countdown,
      effects: [],
    });
  });

  it('hides an offer when the call ends, and a late alert for the same call is kept under it', () => {
    expect(run({ state: OFFERED, input: { kind: 'ended', call: HUDDLE } }).state).toEqual(HIDDEN);
    const late = run({
      state: MATCHED,
      input: { kind: 'alert', moment: 'one-minute', call: SYNC },
    });
    expect(late.state).toEqual({ ...MATCHED, reminder: 'countdown' });
  });

  it('answers Join with nothing on an offer', () => {
    expect(run({ state: OFFERED, input: { kind: 'join' } })).toEqual({
      state: OFFERED,
      effects: [],
    });
  });
});
