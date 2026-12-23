import { describe, expect, it } from 'vitest';
import type { ChipCall, ChipState } from './callChipTypes';
import { CHIP_LEAVE_MS, chipLeaveOf } from './chipLeaveOf';
import { chipTextOf } from './chipTextOf';
import { chipTimeOf } from './chipTimeOf';

const MINUTE = 60_000;
const START = new Date(2026, 10, 27, 14, 5).getTime();

const SYNC: ChipCall = {
  id: 'northwind-sync',
  title: 'Northwind sync',
  start: START,
  end: START + 30 * MINUTE,
  key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: START },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

describe('chipTimeOf', () => {
  it('says how far the start is, then how long ago it was', () => {
    const at = (now: number) => chipTimeOf({ time: { kind: 'start', start: START }, now });

    expect(at(START - 5 * MINUTE)).toBe('in 5 min');
    expect(at(START - 42_000)).toBe('in 42s');
    expect(at(START)).toBe('Started now');
    expect(at(START + 59_000)).toBe('Started now');
    expect(at(START + 2 * MINUTE + 10_000)).toBe('Started 2 min ago');
  });

  it('says since when a call with no event runs', () => {
    expect(chipTimeOf({ time: { kind: 'since', at: START }, now: START })).toBe('since 14:05');
  });

  it('counts what is left in minutes and seconds, and never below zero', () => {
    const left = (until: number) => chipTimeOf({ time: { kind: 'left', until }, now: START });

    expect(left(START + 4 * MINUTE + 12_000)).toBe('4:12');
    expect(left(START + 30_000)).toBe('0:30');
    expect(left(START + 400)).toBe('0:01');
    expect(left(START - 5_000)).toBe('0:00');
  });

  it('reads the transcript clock, frozen while paused', () => {
    const running = { elapsedMs: 12 * MINUTE, runningSince: START };
    const paused = { elapsedMs: 12 * MINUTE, runningSince: null };

    expect(chipTimeOf({ time: { kind: 'record', clock: running }, now: START + 4_000 })).toBe(
      '12:04',
    );
    expect(chipTimeOf({ time: { kind: 'record', clock: paused }, now: START + 4_000 })).toBe(
      '12:00',
    );
  });

  it('writes the saved minutes and the download percent', () => {
    expect(chipTimeOf({ time: { kind: 'minutes', minutes: 42 }, now: START })).toBe('42 min');
    expect(chipTimeOf({ time: { kind: 'percent', percent: 42 }, now: START })).toBe('42%');
  });
});

describe('chipTextOf', () => {
  it('writes every time on a card through the same function', () => {
    const now = START - 42_000;

    expect(chipTextOf({ text: { kind: 'text', text: 'Northwind sync' }, now })).toBe(
      'Northwind sync',
    );
    expect(chipTextOf({ text: { kind: 'start', start: START }, now })).toBe(
      chipTimeOf({ time: { kind: 'start', start: START }, now }),
    );
    expect(chipTextOf({ text: { kind: 'since', at: START }, now })).toBe('since 14:05');
    expect(chipTextOf({ text: { kind: 'countdown', lead: 'Ending in', until: START }, now })).toBe(
      'Ending in 0:42',
    );
  });
});

describe('chipLeaveOf', () => {
  it('lets an offer nobody answered go five minutes after it showed', () => {
    const state: ChipState = {
      kind: 'offered',
      call: SYNC,
      app: 'Chrome',
      offeredAt: START,
      isJoined: false,
      reminder: null,
    };

    expect(chipLeaveOf({ state })).toEqual({
      at: START + CHIP_LEAVE_MS,
      input: { kind: 'lapsed', callId: SYNC.id },
    });
  });

  it('lets the countdown go five minutes after the start, or at the end of a shorter call', () => {
    expect(chipLeaveOf({ state: { kind: 'countdown', call: SYNC } })).toEqual({
      at: START + 5 * MINUTE,
      input: { kind: 'hide' },
    });
    const short: ChipCall = { ...SYNC, end: START + 2 * MINUTE };
    expect(chipLeaveOf({ state: { kind: 'countdown', call: short } })?.at).toBe(START + 2 * MINUTE);
  });

  it('never takes away the five minute reminder, the link check or a hidden chip', () => {
    expect(chipLeaveOf({ state: { kind: 'soon', call: SYNC } })).toBeNull();
    expect(chipLeaveOf({ state: { kind: 'check-link', call: SYNC } })).toBeNull();
    expect(chipLeaveOf({ state: { kind: 'hidden' } })).toBeNull();
  });
});
