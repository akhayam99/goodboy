import { describe, expect, it } from 'vitest';
import type { ChipCall, ChipInput, ChipState } from './callChipTypes';
import { callChipViewOf } from './callChipViewOf';
import { chipFaceOf } from './chipFaceOf';
import { reduceCallChip } from './reduceCallChip';

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 14, 5);
const NOW = START - 3 * MINUTE;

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

const SOON: ChipState = { kind: 'soon', call: SYNC };
const COUNTDOWN: ChipState = { kind: 'countdown', call: SYNC };
const HIDDEN: ChipState = { kind: 'hidden' };

type RunParams = {
  readonly state: ChipState;
  readonly input: ChipInput;
  readonly now?: number;
};

const run = ({ state, input, now = NOW }: RunParams) =>
  reduceCallChip({ state, input, answered: [], now });

const heardOver = ({ state, now = NOW }: Omit<RunParams, 'input'>): ChipState =>
  run({ state, input: { kind: 'detected', call: SYNC, app: 'Chrome' }, now }).state;

type LabelsParams = {
  readonly state: ChipState;
};

const buttonsOf = ({ state }: LabelsParams): ReadonlyArray<string> => {
  const view = callChipViewOf({ state, canTranscribe: true, transcribe: null, now: NOW });
  if (view === null) {
    return [];
  }
  const face = chipFaceOf({ view, now: NOW });
  if (face.kind !== 'card') {
    return [];
  }
  return face.actions.map((button) => `${button.label}:${button.isPrimary ? 'filled' : 'quiet'}`);
};

describe('reduceCallChip, a call heard while a reminder is up', () => {
  it('keeps Join call next to Transcribe call when the call was not opened from here', () => {
    const offered = heardOver({ state: SOON });

    expect(offered).toMatchObject({ kind: 'offered', app: 'Chrome', isJoined: false });
    expect(buttonsOf({ state: offered })).toEqual(['Transcribe call:filled', 'Join call:quiet']);
  });

  it('opens the link from the offer and then shows Transcribe call alone', () => {
    const offered = heardOver({ state: SOON });

    const pressed = run({ state: offered, input: { kind: 'join' } });
    expect(pressed.effects).toEqual([{ kind: 'open-link', call: SYNC }]);

    const joined = run({ state: offered, input: { kind: 'joined', call: SYNC } }).state;
    expect(joined).toMatchObject({ kind: 'offered', app: 'Chrome', isJoined: true });
    expect(buttonsOf({ state: joined })).toEqual(['Transcribe call:filled']);
  });

  it('shows Transcribe call alone on the offer that follows Join call, heard or not', () => {
    const joined = run({ state: SOON, input: { kind: 'joined', call: SYNC } }).state;
    expect(buttonsOf({ state: joined })).toEqual(['Transcribe call:filled']);

    const heard = heardOver({ state: joined });
    expect(heard).toMatchObject({ kind: 'offered', app: 'Chrome', isJoined: true });
    expect(buttonsOf({ state: heard })).toEqual(['Transcribe call:filled']);
  });

  it('brings the reminder back when the heard call goes away before the event is over', () => {
    const offered = heardOver({ state: SOON });

    expect(run({ state: offered, input: { kind: 'ended', call: SYNC } })).toEqual({
      state: SOON,
      effects: [],
    });
  });

  it('brings back the last minute reminder that came while the offer was up', () => {
    const offered = heardOver({ state: SOON });
    const later = run({
      state: offered,
      input: { kind: 'alert', moment: 'one-minute', call: SYNC },
      now: START - MINUTE,
    }).state;

    expect(later).toMatchObject({ kind: 'offered', app: 'Chrome' });
    expect(
      run({ state: later, input: { kind: 'ended', call: SYNC }, now: START - 30_000 }).state,
    ).toEqual(COUNTDOWN);
  });

  it('brings the reminder back, with no answer kept, when the offer lapses by itself', () => {
    const offered = heardOver({ state: COUNTDOWN, now: START - 30_000 });

    expect(
      run({ state: offered, input: { kind: 'lapsed', callId: SYNC.id }, now: START + 4 * MINUTE }),
    ).toEqual({ state: COUNTDOWN, effects: [] });
  });

  it('brings nothing back once the reminder would be gone, and still keeps no answer', () => {
    const offered = heardOver({ state: COUNTDOWN, now: START + MINUTE });

    expect(
      run({ state: offered, input: { kind: 'lapsed', callId: SYNC.id }, now: START + 6 * MINUTE }),
    ).toEqual({ state: HIDDEN, effects: [] });
    expect(
      run({ state: offered, input: { kind: 'ended', call: SYNC }, now: SYNC.end }).state,
    ).toEqual(HIDDEN);
  });

  it('brings no reminder back for an offer that came with none up', () => {
    const offered = heardOver({ state: HIDDEN });

    expect(run({ state: offered, input: { kind: 'ended', call: SYNC } }).state).toEqual(HIDDEN);
  });

  it('holds notifications to the end of an accepted event that has no call link', () => {
    const plain: ChipCall = { ...SYNC, link: null };

    const accepted = run({
      state: { kind: 'countdown', call: plain },
      input: { kind: 'accepted', call: plain },
    });

    expect(accepted.state).toEqual(HIDDEN);
    expect(accepted.effects).toContainEqual({ kind: 'quiet', eventId: plain.id, until: plain.end });
  });

  it('brings back the reminder of an event with no call link when its offer lapses', () => {
    const plain: ChipCall = { ...SYNC, link: null };
    const offered: ChipState = {
      kind: 'offered',
      call: plain,
      app: 'Chrome',
      offeredAt: NOW,
      isJoined: false,
      reminder: 'soon',
    };

    const lapsed = run({ state: offered, input: { kind: 'lapsed', callId: plain.id } });

    expect(lapsed).toEqual({ state: { kind: 'soon', call: plain }, effects: [] });
    expect(run({ state: offered, input: { kind: 'join' } })).toEqual({
      state: offered,
      effects: [],
    });
  });

  it('counts the x as the answer', () => {
    const offered = heardOver({ state: SOON });

    expect(run({ state: offered, input: { kind: 'hide' } })).toEqual({
      state: HIDDEN,
      effects: [{ kind: 'answered', call: SYNC, at: NOW, isDeclined: true }],
    });
  });

  it('hides the offer of a call I opened from here when it goes away', () => {
    const joined = run({ state: SOON, input: { kind: 'joined', call: SYNC } }).state;
    const heard = heardOver({ state: joined });

    expect(run({ state: heard, input: { kind: 'ended', call: SYNC } }).state).toEqual(HIDDEN);
  });
});
