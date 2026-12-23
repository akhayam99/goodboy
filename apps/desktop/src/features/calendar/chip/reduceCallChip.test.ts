import { describe, expect, it } from 'vitest';
import type { ChipCall, ChipInput, ChipState } from './callChipTypes';
import { reduceCallChip } from './reduceCallChip';

const START = Date.UTC(2026, 10, 27, 10, 30);
const MINUTE = 60_000;

const SYNC: ChipCall = {
  id: 'northwind-sync',
  title: 'Northwind sync',
  start: START,
  end: START + 30 * MINUTE,
  key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: START },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: ['Mara Acme', 'Dov Cascadia'],
};

const UNKNOWN: ChipCall = {
  ...SYNC,
  id: 'harborline-review',
  link: 'https://calls.harborline.example/r/1',
  isLinkTrusted: false,
};

const HIDDEN: ChipState = { kind: 'hidden' };

type RunParams = {
  readonly state: ChipState;
  readonly input: ChipInput;
  readonly answered?: ReadonlyArray<string>;
  readonly now?: number;
};

const run = ({ state, input, answered = [], now = START - 5 * MINUTE }: RunParams) =>
  reduceCallChip({ state, input, answered, now });

describe('reduceCallChip', () => {
  it('shows the call five minutes before and the countdown one minute before', () => {
    const soon = run({
      state: HIDDEN,
      input: { kind: 'alert', moment: 'five-minutes', call: SYNC },
    });
    expect(soon.state).toEqual({ kind: 'soon', call: SYNC });
    const countdown = run({
      state: soon.state,
      input: { kind: 'alert', moment: 'one-minute', call: SYNC },
      now: START - MINUTE,
    });
    expect(countdown.state).toEqual({ kind: 'countdown', call: SYNC });
    expect(countdown.effects).toEqual([]);
  });

  it('asks to open a link from a known call app at once and changes nothing yet', () => {
    const countdown: ChipState = { kind: 'countdown', call: SYNC };
    const asked = run({ state: countdown, input: { kind: 'join' } });
    expect(asked.state).toBe(countdown);
    expect(asked.effects).toEqual([{ kind: 'open-link', call: SYNC }]);
  });

  it('offers the transcript and goes quiet once the link opened, from the chip or the panel', () => {
    for (const state of [{ kind: 'countdown', call: SYNC } satisfies ChipState, HIDDEN]) {
      const joined = run({ state, input: { kind: 'joined', call: SYNC } });
      expect(joined.state).toEqual({
        kind: 'offered',
        call: SYNC,
        app: null,
        offeredAt: START - 5 * MINUTE,
        isJoined: true,
        reminder: null,
      });
      expect(joined.effects).toEqual([{ kind: 'quiet', eventId: SYNC.id, until: SYNC.end }]);
    }
  });

  it('stays loud when the opened call is far ahead or already over', () => {
    for (const now of [START - 60 * MINUTE, SYNC.end]) {
      const early = run({ state: HIDDEN, input: { kind: 'joined', call: SYNC }, now });
      expect(early).toEqual({ state: HIDDEN, effects: [] });
    }
  });

  it('goes quiet and offers nothing again when I open a call I already answered', () => {
    const joined = run({
      state: HIDDEN,
      input: { kind: 'joined', call: SYNC },
      answered: [SYNC.id],
    });
    expect(joined.state).toBe(HIDDEN);
    expect(joined.effects).toEqual([{ kind: 'quiet', eventId: SYNC.id, until: SYNC.end }]);
  });

  it('keeps the card of another call when I open a call from the panel', () => {
    const other: ChipState = { kind: 'countdown', call: UNKNOWN };
    const joined = run({ state: other, input: { kind: 'joined', call: SYNC } });
    expect(joined.state).toBe(other);
    expect(joined.effects).toEqual([{ kind: 'quiet', eventId: SYNC.id, until: SYNC.end }]);
  });

  it('shows the host of an unknown link first and opens it on the second click', () => {
    const first = run({ state: { kind: 'countdown', call: UNKNOWN }, input: { kind: 'join' } });
    expect(first.state).toEqual({ kind: 'check-link', call: UNKNOWN });
    expect(first.effects).toEqual([]);
    const second = run({ state: first.state, input: { kind: 'join' } });
    expect(second.effects).toEqual([{ kind: 'open-link', call: UNKNOWN }]);
  });

  it('never reminds me of a call I already answered', () => {
    const late = run({
      state: HIDDEN,
      input: { kind: 'alert', moment: 'one-minute', call: SYNC },
      answered: [SYNC.id],
      now: START - MINUTE,
    });
    expect(late.state).toBe(HIDDEN);
  });

  it('hides when the call ends and ignores the end of another call', () => {
    const soon: ChipState = { kind: 'soon', call: UNKNOWN };
    expect(run({ state: soon, input: { kind: 'ended', call: SYNC } }).state).toBe(soon);
    expect(run({ state: soon, input: { kind: 'ended', call: UNKNOWN } }).state).toEqual(HIDDEN);
    const over = run({
      state: HIDDEN,
      input: { kind: 'alert', moment: 'one-minute', call: SYNC },
      now: SYNC.end,
    });
    expect(over.state).toBe(HIDDEN);
  });

  it('hides a reminder with nothing to remember, and never acts once hidden', () => {
    expect(run({ state: { kind: 'soon', call: SYNC }, input: { kind: 'hide' } })).toEqual({
      state: HIDDEN,
      effects: [],
    });
    const joined = run({ state: HIDDEN, input: { kind: 'join' } });
    expect(joined).toEqual({ state: HIDDEN, effects: [] });
  });
});
