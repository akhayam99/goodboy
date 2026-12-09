import { describe, expect, it } from 'vitest';
import { freeGapsOf } from './freeGapsOf';

const MINUTE = 60_000;
const FROM = new Date(2026, 11, 2, 9, 0).getTime();
const TO = FROM + 480 * MINUTE;

type SpanParams = {
  readonly at: number;
  readonly minutes: number;
};

const spanOf = ({ at, minutes }: SpanParams) => ({
  start: FROM + at * MINUTE,
  end: FROM + (at + minutes) * MINUTE,
});

describe('freeGapsOf', () => {
  it('returns the whole range when nothing is busy', () => {
    expect(freeGapsOf({ busy: [], from: FROM, to: TO, minMs: 15 * MINUTE })).toEqual([
      { start: FROM, end: TO },
    ]);
  });

  it('returns the gaps between meetings and drops the ones that are too short', () => {
    const busy = [
      spanOf({ at: 60, minutes: 30 }),
      spanOf({ at: 100, minutes: 30 }),
      spanOf({ at: 200, minutes: 60 }),
    ];

    expect(freeGapsOf({ busy, from: FROM, to: TO, minMs: 15 * MINUTE })).toEqual([
      { start: FROM, end: FROM + 60 * MINUTE },
      { start: FROM + 130 * MINUTE, end: FROM + 200 * MINUTE },
      { start: FROM + 260 * MINUTE, end: TO },
    ]);
  });

  it('merges overlapping meetings and never starts a gap inside one', () => {
    const busy = [spanOf({ at: 60, minutes: 120 }), spanOf({ at: 90, minutes: 30 })];

    expect(freeGapsOf({ busy, from: FROM, to: TO, minMs: 15 * MINUTE })).toEqual([
      { start: FROM, end: FROM + 60 * MINUTE },
      { start: FROM + 180 * MINUTE, end: TO },
    ]);
  });

  it('returns nothing once a meeting runs past the end of the range', () => {
    const busy = [spanOf({ at: 0, minutes: 600 })];

    expect(freeGapsOf({ busy, from: FROM, to: TO, minMs: 15 * MINUTE })).toEqual([]);
  });
});
