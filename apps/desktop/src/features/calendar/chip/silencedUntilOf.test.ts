import { describe, expect, it } from 'vitest';
import type { ChipCall } from './callChipTypes';
import type { ActiveOffer } from './callOfferStore';
import { BROWSER_SILENCE_MS, silencedUntilOf } from './silencedUntilOf';

const AT = 1_000_000;

const HUDDLE: ChipCall = {
  id: 'adhoc:chrome:1:1',
  title: 'Chrome call, 14:05',
  start: 1,
  end: 2,
  key: { sourceId: null, eventUid: 'adhoc:chrome:1:1', occurrenceDate: 1 },
  link: null,
  isLinkTrusted: false,
  people: [],
};

const BROWSER: ActiveOffer = {
  callId: HUDDLE.id,
  family: 'chrome',
  kind: 'browser',
  episodeKey: 'chrome:1:1',
};

describe('silencedUntilOf', () => {
  it('silences browser offers for thirty minutes after Not now on a browser call with no event', () => {
    expect(silencedUntilOf({ active: BROWSER, call: HUDDLE, at: AT, silencedUntil: 0 })).toBe(
      AT + BROWSER_SILENCE_MS,
    );
    expect(BROWSER_SILENCE_MS).toBe(30 * 60_000);
  });

  it('never shortens a silence that already runs longer', () => {
    const longer = AT + 2 * BROWSER_SILENCE_MS;

    expect(silencedUntilOf({ active: BROWSER, call: HUDDLE, at: AT, silencedUntil: longer })).toBe(
      longer,
    );
  });

  it('silences nothing for an app, an event with or without a call link, or another call', () => {
    const app: ActiveOffer = { ...BROWSER, kind: 'app' };
    const matched: ChipCall = {
      ...HUDDLE,
      key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: 1 },
      link: 'https://meet.google.com/abc-defg-hij',
    };
    const planned: ChipCall = { ...matched, link: null };
    const other: ChipCall = { ...HUDDLE, id: 'adhoc:chrome:2:2' };

    expect(silencedUntilOf({ active: app, call: HUDDLE, at: AT, silencedUntil: 7 })).toBe(7);
    expect(silencedUntilOf({ active: BROWSER, call: matched, at: AT, silencedUntil: 7 })).toBe(7);
    expect(silencedUntilOf({ active: BROWSER, call: planned, at: AT, silencedUntil: 7 })).toBe(7);
    expect(silencedUntilOf({ active: BROWSER, call: other, at: AT, silencedUntil: 7 })).toBe(7);
    expect(silencedUntilOf({ active: null, call: HUDDLE, at: AT, silencedUntil: 7 })).toBe(7);
  });
});
