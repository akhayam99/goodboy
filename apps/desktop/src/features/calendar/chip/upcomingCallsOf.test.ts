import { describe, expect, it } from 'vitest';
import type { ChipCall } from './callChipTypes';
import { upcomingCallsOf } from './upcomingCallsOf';

const NOW = Date.UTC(2026, 10, 27, 10, 0);
const MINUTE = 60_000;

type CallParams = {
  readonly id: string;
  readonly end: number;
};

const callOf = ({ id, end }: CallParams): ChipCall => ({
  id,
  title: `Northwind ${id}`,
  start: end - 30 * MINUTE,
  end,
  key: { sourceId: null, eventUid: id, occurrenceDate: end },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
});

describe('upcomingCallsOf', () => {
  it('keeps a call that has not ended and drops one that ended, even inside the live grace', () => {
    const running = callOf({ id: 'running', end: NOW + MINUTE });
    const ending = callOf({ id: 'ending', end: NOW });
    const over = callOf({ id: 'over', end: NOW - 5 * MINUTE });

    expect(upcomingCallsOf({ live: [running, ending, over], now: NOW })).toEqual([running]);
  });
});
