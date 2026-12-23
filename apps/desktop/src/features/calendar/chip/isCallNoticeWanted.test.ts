import { describe, expect, it } from 'vitest';
import type { ChipCall, ChipState } from './callChipTypes';
import { isCallNoticeWanted } from './isCallNoticeWanted';

const SYNC: ChipCall = {
  id: 'northwind-sync',
  title: 'Northwind sync',
  start: 1_000,
  end: 2_000,
  key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: 1_000 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const HEARD: ChipState = {
  kind: 'offered',
  call: SYNC,
  app: 'Chrome',
  offeredAt: 900,
  isJoined: false,
  reminder: 'soon',
};

describe('isCallNoticeWanted', () => {
  it('keeps the reminder inside Goodboy for a call that was only heard', () => {
    expect(isCallNoticeWanted({ call: SYNC, chip: HEARD, answered: [] })).toBe(true);
  });

  it('wants none for a call I opened from here or already answered', () => {
    const joined: ChipState = { ...HEARD, isJoined: true };

    expect(isCallNoticeWanted({ call: SYNC, chip: joined, answered: [] })).toBe(false);
    expect(isCallNoticeWanted({ call: SYNC, chip: HEARD, answered: [SYNC.id] })).toBe(false);
  });
});
