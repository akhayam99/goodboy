import { describe, expect, it } from 'vitest';
import { meetingBarOf } from './meetingBarOf';

const BASE = {
  clock: '0:00',
  minutes: 0,
  reason: null,
  hasSettings: false,
  canJoin: true,
  isBlocked: false,
  isConsenting: false,
  canCopy: false,
} as const;

const keysOf = (canRecord: boolean): ReadonlyArray<string> =>
  meetingBarOf({ ...BASE, moment: 'before', canRecord }).actions.map((action) => action.key);

describe('the transcript bar before a call', () => {
  it('offers Start transcript where the recorder exists', () => {
    expect(keysOf(true)).toEqual(['join', 'start']);
  });

  it('keeps Join call and drops Start transcript where it does not', () => {
    expect(keysOf(false)).toEqual(['join']);
  });

  it('says transcripts are recorded on a Mac instead of promising a start', () => {
    const view = meetingBarOf({ ...BASE, moment: 'no-link', canRecord: false });

    expect(view.hint).toBe('Transcripts are recorded on a Mac for now.');
  });
});
