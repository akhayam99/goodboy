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
const OFFERED: ChipState = { kind: 'offered', call: HUDDLE, app: 'Slack', offeredAt: START };

type RunParams = {
  readonly state: ChipState;
  readonly input: ChipInput;
  readonly now?: number;
};

const run = ({ state, input, now = START }: RunParams) => reduceCallChip({ state, input, now });

describe('reduceCallChip, the offer', () => {
  it('offers a heard call once from a hidden chip and writes nothing', () => {
    const offered = run({ state: HIDDEN, input: { kind: 'detected', call: HUDDLE, app: 'Slack' } });

    expect(offered).toEqual({ state: OFFERED, effects: [] });
  });

  it('replaces the card of the same call, and leaves any other chip alone', () => {
    const countdown: ChipState = { kind: 'countdown', call: SYNC };
    const matched = run({
      state: countdown,
      input: { kind: 'detected', call: SYNC, app: 'Chrome' },
    });
    expect(matched.state).toEqual({ kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START });

    for (const state of [
      countdown,
      { kind: 'in-call', call: HUDDLE, joinedAt: START } satisfies ChipState,
      { kind: 'after', call: HUDDLE, joinedAt: START, held: [] } satisfies ChipState,
      OFFERED,
    ]) {
      const other = run({ state, input: { kind: 'detected', call: HUDDLE, app: 'Zoom' } });
      expect(other.state).toBe(state);
    }
  });

  it('leaves Join call for the offer when the call starts in the event app', () => {
    for (const state of [
      { kind: 'soon', call: SYNC } satisfies ChipState,
      { kind: 'countdown', call: SYNC } satisfies ChipState,
      { kind: 'check-link', call: SYNC } satisfies ChipState,
      { kind: 'snoozed', call: SYNC, until: START } satisfies ChipState,
    ]) {
      const matched = run({ state, input: { kind: 'detected', call: SYNC, app: 'Chrome' } });
      expect(matched).toEqual({
        state: { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START },
        effects: [],
      });
    }
  });

  it('goes straight to the offer when I joined from the chip and the call is then heard', () => {
    const joined: ChipState = { kind: 'in-call', call: SYNC, joinedAt: START - MINUTE };

    const matched = run({ state: joined, input: { kind: 'detected', call: SYNC, app: 'Chrome' } });

    expect(matched).toEqual({
      state: { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START },
      effects: [],
    });
  });

  it('does not offer again to a call whose offer I already answered', () => {
    const answered: ChipState = {
      kind: 'in-call',
      call: SYNC,
      joinedAt: START,
      isOfferAnswered: true,
    };

    const heard = run({ state: answered, input: { kind: 'detected', call: SYNC, app: 'Chrome' } });

    expect(heard.state).toBe(answered);
  });

  it('keeps the quiet view of another call when a joined call is heard', () => {
    const joined: ChipState = { kind: 'in-call', call: SYNC, joinedAt: START - MINUTE };

    const other = run({ state: joined, input: { kind: 'detected', call: HUDDLE, app: 'Slack' } });

    expect(other.state).toBe(joined);
  });

  it('demotes Not now to the quiet in-call view, with no quiet hold for a call with no event', () => {
    const declined = run({ state: OFFERED, input: { kind: 'not-now' } });

    expect(declined.state).toEqual({
      kind: 'in-call',
      call: HUDDLE,
      joinedAt: START,
      isOfferAnswered: true,
    });
    expect(declined.effects).toEqual([{ kind: 'declined', call: HUDDLE, at: START }]);
  });

  it('holds notices until the event ends when Not now is pressed on a matched call', () => {
    const matched: ChipState = { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START };

    const declined = run({ state: matched, input: { kind: 'not-now' } });

    expect(declined.state.kind).toBe('in-call');
    expect(declined.effects).toEqual([
      { kind: 'quiet', eventId: SYNC.id, until: SYNC.end },
      { kind: 'declined', call: SYNC, at: START },
    ]);
  });

  it('ignores Not now when nothing is offered', () => {
    for (const state of [
      HIDDEN,
      { kind: 'in-call', call: HUDDLE, joinedAt: START } satisfies ChipState,
    ]) {
      expect(run({ state, input: { kind: 'not-now' } })).toEqual({ state, effects: [] });
    }
  });

  it('moves an accepted offer to the in-call view only for the call that was accepted', () => {
    const accepted = run({ state: OFFERED, input: { kind: 'accepted', callId: HUDDLE.id } });
    expect(accepted).toEqual({
      state: { kind: 'in-call', call: HUDDLE, joinedAt: START, isOfferAnswered: true },
      effects: [],
    });

    const other = run({ state: OFFERED, input: { kind: 'accepted', callId: 'adhoc:zoom:1:1' } });
    expect(other.state).toBe(OFFERED);
  });

  it('demotes an offer nobody answered to the quiet in-call view, with no silence and no decline', () => {
    const lapsed = run({ state: OFFERED, input: { kind: 'lapsed', callId: HUDDLE.id } });
    expect(lapsed).toEqual({
      state: { kind: 'in-call', call: HUDDLE, joinedAt: START, isOfferAnswered: true },
      effects: [],
    });

    const matched: ChipState = { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START };
    expect(run({ state: matched, input: { kind: 'lapsed', callId: SYNC.id } })).toEqual({
      state: { kind: 'in-call', call: SYNC, joinedAt: START, isOfferAnswered: true },
      effects: [],
    });
  });

  it('holds notices for a matched call only once the owner accepted it', () => {
    const matched: ChipState = { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START };

    expect(run({ state: matched, input: { kind: 'accepted', callId: SYNC.id } }).effects).toEqual([
      { kind: 'quiet', eventId: SYNC.id, until: SYNC.end },
    ]);
  });

  it('ignores a lapse for another call and when nothing is offered', () => {
    expect(run({ state: OFFERED, input: { kind: 'lapsed', callId: 'adhoc:zoom:1:1' } }).state).toBe(
      OFFERED,
    );
    const inCall: ChipState = { kind: 'in-call', call: HUDDLE, joinedAt: START };
    expect(run({ state: inCall, input: { kind: 'lapsed', callId: HUDDLE.id } })).toEqual({
      state: inCall,
      effects: [],
    });
  });

  it('lets a call from another app replace a quiet in-call view of a call with no event', () => {
    const zoom: ChipCall = { ...HUDDLE, id: 'adhoc:zoom:1:1', title: 'Zoom call, 14:20' };
    const quiet: ChipState = { kind: 'in-call', call: HUDDLE, joinedAt: START };

    const offered = run({ state: quiet, input: { kind: 'detected', call: zoom, app: 'Zoom' } });

    expect(offered.state).toEqual({ kind: 'offered', call: zoom, app: 'Zoom', offeredAt: START });
  });

  it('keeps the in-call view of a calendar event when another call is heard', () => {
    const held: ChipState = { kind: 'in-call', call: SYNC, joinedAt: START };

    const other = run({ state: held, input: { kind: 'detected', call: HUDDLE, app: 'Slack' } });

    expect(other.state).toBe(held);
  });

  it('hides an offer on Hide and when the call ends, and a late alert for the same call does not cover it', () => {
    expect(run({ state: OFFERED, input: { kind: 'hide' } }).state).toEqual(HIDDEN);
    expect(run({ state: OFFERED, input: { kind: 'ended', call: HUDDLE, held: [] } }).state).toEqual(
      HIDDEN,
    );
    const matched: ChipState = { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START };
    const late = run({
      state: matched,
      input: { kind: 'alert', moment: 'one-minute', call: SYNC },
    });
    expect(late.state).toBe(matched);
  });

  it('never opens a link for a call with no link, and answers Join with nothing on an offer', () => {
    const inCall: ChipState = { kind: 'in-call', call: HUDDLE, joinedAt: START };

    expect(run({ state: inCall, input: { kind: 'return' } })).toEqual({
      state: inCall,
      effects: [],
    });
    expect(run({ state: OFFERED, input: { kind: 'join' } })).toEqual({
      state: OFFERED,
      effects: [],
    });
    expect(run({ state: OFFERED, input: { kind: 'snooze' } })).toEqual({
      state: OFFERED,
      effects: [],
    });
  });

  it('opens the call link from an offer that matched an event', () => {
    const matched: ChipState = { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: START };

    expect(run({ state: matched, input: { kind: 'return' } }).effects).toEqual([
      { kind: 'open-link', call: SYNC },
    ]);
  });
});
