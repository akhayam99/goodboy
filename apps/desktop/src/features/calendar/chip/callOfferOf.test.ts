import type { CallPresenceFamily, CallPresenceSnapshot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { AD_HOC_SPAN_MS } from './adhocCallOf';
import type { ChipCall, ChipState } from './callChipTypes';
import { callOfferOf } from './callOfferOf';
import { offerKeyOf } from './offerKeyOf';

const NOW = new Date(2026, 11, 1, 14, 10).getTime();
const MINUTE = 60_000;

const familyOf = (overrides: Partial<CallPresenceFamily>): CallPresenceFamily => ({
  family: 'slack',
  label: 'Slack',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: NOW - 5 * MINUTE,
  goneAtMs: null,
  isMeasured: false,
  canEndByPresence: false,
  canFollowMute: false,
  ...overrides,
});

const snapshotOf = (families: ReadonlyArray<CallPresenceFamily>): CallPresenceSnapshot => ({
  revision: 3,
  isWatching: true,
  families,
});

const SYNC: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: NOW - 10 * MINUTE,
  end: NOW + 20 * MINUTE,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: NOW - 10 * MINUTE },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const HIDDEN: ChipState = { kind: 'hidden' };

type OfferParams = {
  readonly snapshot?: CallPresenceSnapshot | null;
  readonly calls?: ReadonlyArray<ChipCall>;
  readonly handled?: ReadonlyArray<string>;
  readonly answered?: ReadonlyArray<string>;
  readonly silencedUntil?: number;
  readonly chip?: ChipState;
  readonly canOffer?: boolean;
  readonly now?: number;
};

const offerOf = ({
  snapshot = snapshotOf([familyOf({})]),
  calls = [],
  handled = [],
  answered = [],
  silencedUntil = 0,
  chip = HIDDEN,
  canOffer = true,
  now = NOW,
}: OfferParams) =>
  callOfferOf({ snapshot, calls, handled, answered, silencedUntil, chip, canOffer, now });

describe('callOfferOf', () => {
  it('names a call from an app with no event by the app and the time it started', () => {
    const offer = offerOf({});

    expect(offer?.app).toBe('Slack');
    expect(offer?.call.title).toBe('Slack huddle, 14:05');
    expect(offer?.call.link).toBeNull();
    expect(offer?.call.key).toEqual({
      sourceId: null,
      eventUid: offer?.call.id,
      occurrenceDate: NOW - 5 * MINUTE,
    });
    expect(offer?.call.end).toBe(NOW - 5 * MINUTE + AD_HOC_SPAN_MS);
    expect(offer?.active).toEqual({
      callId: offer?.call.id,
      family: 'slack',
      kind: 'app',
      episodeKey: offerKeyOf({ family: familyOf({}) }),
    });
  });

  it('calls a browser call a call, and takes the event that is live as its name', () => {
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });

    expect(offerOf({ snapshot: snapshotOf([chrome]) })?.call.title).toBe('Chrome call, 14:05');
    const matched = offerOf({ snapshot: snapshotOf([chrome]), calls: [SYNC] });
    expect(matched?.call).toBe(SYNC);
    expect(matched?.app).toBe('Chrome');
  });

  it('matches an event from five minutes before its start to fifteen minutes after its end', () => {
    const edges: ReadonlyArray<readonly [number, boolean]> = [
      [SYNC.start - 5 * MINUTE - 1, false],
      [SYNC.start - 5 * MINUTE, true],
      [SYNC.end + 15 * MINUTE, true],
      [SYNC.end + 15 * MINUTE + 1, false],
    ];
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    for (const [now, isMatched] of edges) {
      const offer = offerOf({ snapshot: snapshotOf([chrome]), calls: [SYNC], now });
      expect(offer?.call.id === SYNC.id).toBe(isMatched);
    }
  });

  it('picks the live event that started last when two overlap', () => {
    const later: ChipCall = { ...SYNC, id: 'northwind-sync', start: NOW - 2 * MINUTE };

    const snapshot = snapshotOf([familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' })]);

    expect(offerOf({ snapshot, calls: [SYNC, later] })?.call.id).toBe('northwind-sync');
    expect(offerOf({ snapshot, calls: [later, SYNC] })?.call.id).toBe('northwind-sync');
  });

  it('never gives a Slack huddle the name of a Meet event, and gives Zoom the name of a Zoom event', () => {
    const slack = offerOf({ calls: [SYNC] });
    expect(slack?.call.id.startsWith('adhoc:')).toBe(true);
    expect(slack?.call.link).toBeNull();

    const zoomEvent: ChipCall = { ...SYNC, id: 'acme-review', link: 'https://acme.zoom.us/j/123' };
    const zoom = familyOf({ family: 'zoom', label: 'Zoom' });
    expect(offerOf({ snapshot: snapshotOf([zoom]), calls: [zoomEvent] })?.call).toBe(zoomEvent);
    expect(offerOf({ snapshot: snapshotOf([zoom]), calls: [SYNC] })?.call.link).toBeNull();
  });

  it('matches the event of the family that holds the call even when another event is live', () => {
    const zoomEvent: ChipCall = { ...SYNC, id: 'acme-review', link: 'https://acme.zoom.us/j/123' };
    const zoom = familyOf({ family: 'zoom', label: 'Zoom' });

    const offer = offerOf({
      snapshot: snapshotOf([zoom]),
      calls: [{ ...SYNC, start: NOW }, zoomEvent],
    });

    expect(offer?.call).toBe(zoomEvent);
  });

  it('offers nothing while the family is gone, the snapshot is off or missing, or an episode was handled', () => {
    expect(
      offerOf({ snapshot: snapshotOf([familyOf({ phase: 'gone', goneAtMs: NOW })]) }),
    ).toBeNull();
    expect(offerOf({ snapshot: { ...snapshotOf([familyOf({})]), isWatching: false } })).toBeNull();
    expect(offerOf({ snapshot: null })).toBeNull();
    expect(offerOf({ handled: [offerKeyOf({ family: familyOf({}) })] })).toBeNull();
  });

  it('offers a new episode of a handled family and a rejoin of the same episode never twice', () => {
    const handled = [offerKeyOf({ family: familyOf({}) })];

    expect(offerOf({ handled, snapshot: snapshotOf([familyOf({ episode: 2 })]) })).not.toBeNull();
    expect(offerOf({ handled, snapshot: snapshotOf([familyOf({ phase: 'present' })]) })).toBeNull();
  });

  it('offers nothing while a recording, a model download or a missing model blocks the start', () => {
    expect(offerOf({ canOffer: false })).toBeNull();
  });

  it('offers nothing for a call the chip already offers or that I already answered', () => {
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    const offered: ChipState = {
      kind: 'offered',
      call: SYNC,
      app: 'Chrome',
      offeredAt: NOW,
      isJoined: false,
      reminder: null,
    };

    expect(offerOf({ snapshot: snapshotOf([chrome]), calls: [SYNC], chip: offered })).toBeNull();
    expect(
      offerOf({ snapshot: snapshotOf([chrome]), calls: [SYNC], answered: [SYNC.id] }),
    ).toBeNull();
  });

  it('offers a matched event I opened from the chip as soon as its app hears the call', () => {
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    const joined: ChipState = {
      kind: 'offered',
      call: SYNC,
      app: null,
      offeredAt: NOW - MINUTE,
      isJoined: true,
      reminder: null,
    };

    const offer = offerOf({ snapshot: snapshotOf([chrome]), calls: [SYNC], chip: joined });

    expect(offer?.call).toBe(SYNC);
    expect(offer?.app).toBe('Chrome');
  });

  it('offers a matched event from the Join call prompts, not only from a hidden chip', () => {
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    for (const chip of [
      { kind: 'soon', call: SYNC } satisfies ChipState,
      { kind: 'countdown', call: SYNC } satisfies ChipState,
      { kind: 'check-link', call: SYNC } satisfies ChipState,
    ]) {
      const offer = offerOf({ snapshot: snapshotOf([chrome]), calls: [SYNC], chip });
      expect(offer?.call).toBe(SYNC);
    }
  });

  it('offers a call from an app that is not the event app only as a call with no event', () => {
    const zoom = familyOf({ family: 'zoom', label: 'Zoom' });
    const joined: ChipState = {
      kind: 'offered',
      call: SYNC,
      app: null,
      offeredAt: NOW - MINUTE,
      isJoined: true,
      reminder: null,
    };

    const offer = offerOf({ snapshot: snapshotOf([zoom]), calls: [SYNC], chip: joined });

    expect(offer?.call.link).toBeNull();
    expect(offer?.call.id).not.toBe(SYNC.id);
  });

  it('offers nothing before the event window opens, so an early call is not matched', () => {
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    const early: ChipCall = { ...SYNC, start: NOW + 40 * MINUTE, end: NOW + 70 * MINUTE };

    const offer = offerOf({ snapshot: snapshotOf([chrome]), calls: [early] });

    expect(offer?.call.link).toBeNull();
  });

  it('keeps browser offers silent for a call with no event, and not an app or a matched event', () => {
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    const silencedUntil = NOW + 30 * MINUTE;

    expect(offerOf({ snapshot: snapshotOf([chrome]), silencedUntil })).toBeNull();
    expect(offerOf({ snapshot: snapshotOf([familyOf({})]), silencedUntil })).not.toBeNull();
    expect(
      offerOf({ snapshot: snapshotOf([chrome]), silencedUntil, calls: [SYNC] }),
    ).not.toBeNull();
    expect(offerOf({ snapshot: snapshotOf([chrome]), silencedUntil: NOW })).not.toBeNull();
  });

  it('skips a silenced browser and offers the app that started earlier', () => {
    const chrome = familyOf({
      family: 'chrome',
      label: 'Chrome',
      kind: 'browser',
      startedAtMs: NOW - MINUTE,
    });
    const slack = familyOf({ startedAtMs: NOW - 5 * MINUTE });

    const offer = offerOf({
      snapshot: snapshotOf([slack, chrome]),
      silencedUntil: NOW + MINUTE,
    });

    expect(offer?.app).toBe('Slack');
  });
});
