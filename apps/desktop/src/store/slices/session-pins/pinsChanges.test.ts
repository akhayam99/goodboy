import { describe, expect, it } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { addPin, placePin, removePin } from './pinsChanges';
import type { SessionPin } from './state';

const id = (name: string) => `session-${name}` as SessionId;

const PINS: ReadonlyArray<SessionPin> = [
  { id: id('ledger'), at: 10 },
  { id: id('relay'), at: 20 },
  { id: id('payments'), at: 30 },
];

const idsOf = (pins: ReadonlyArray<SessionPin>) => pins.map((pin) => pin.id);

describe('placePin', () => {
  it('puts a new pin before a neighbour and keeps the times strictly rising', () => {
    const placed = placePin({ sessionId: id('notify'), beforeId: id('relay'), now: 99 })(PINS);
    expect(idsOf(placed)).toEqual([id('ledger'), id('notify'), id('relay'), id('payments')]);
    const times = placed.map((pin) => pin.at);
    expect(times).toEqual([...times].sort((first, second) => first - second));
    expect(new Set(times).size).toBe(times.length);
  });

  it('puts a pin at the top and at the end', () => {
    expect(
      idsOf(placePin({ sessionId: id('notify'), beforeId: id('ledger'), now: 99 })(PINS)),
    ).toEqual([id('notify'), id('ledger'), id('relay'), id('payments')]);
    expect(idsOf(placePin({ sessionId: id('notify'), beforeId: null, now: 99 })(PINS))).toEqual([
      id('ledger'),
      id('relay'),
      id('payments'),
      id('notify'),
    ]);
  });

  it('makes room between pins that hold neighbouring times', () => {
    const tight: ReadonlyArray<SessionPin> = [
      { id: id('ledger'), at: 10 },
      { id: id('relay'), at: 11 },
    ];
    const placed = placePin({ sessionId: id('notify'), beforeId: id('relay'), now: 50 })(tight);
    expect(idsOf(placed)).toEqual([id('ledger'), id('notify'), id('relay')]);
    expect(new Set(placed.map((pin) => pin.at)).size).toBe(3);
  });

  it('moves a pinned session and keeps every id once', () => {
    const placed = placePin({ sessionId: id('payments'), beforeId: id('ledger'), now: 99 })(PINS);
    expect(idsOf(placed)).toEqual([id('payments'), id('ledger'), id('relay')]);
  });

  it('returns the same list when the place is the one it already holds', () => {
    expect(placePin({ sessionId: id('relay'), beforeId: id('payments'), now: 99 })(PINS)).toBe(
      PINS,
    );
    expect(placePin({ sessionId: id('payments'), beforeId: null, now: 99 })(PINS)).toBe(PINS);
  });

  it('puts a session at the end when the neighbour is no longer pinned', () => {
    expect(
      idsOf(placePin({ sessionId: id('notify'), beforeId: id('ghost'), now: 99 })(PINS)),
    ).toEqual([id('ledger'), id('relay'), id('payments'), id('notify')]);
  });
});

describe('addPin and removePin', () => {
  it('puts a new pin last, whatever the clock says, and takes one out', () => {
    const grown = addPin({ sessionId: id('notify'), now: 5 })(PINS);
    const trimmed = removePin({ sessionId: id('relay') })(grown);

    expect(idsOf(grown).at(-1)).toBe(id('notify'));
    expect(idsOf(trimmed)).toEqual([id('ledger'), id('payments'), id('notify')]);
  });
});
