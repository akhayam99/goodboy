import { describe, expect, it } from 'vitest';
import { calendarNoticeOf } from './calendarNoticeOf';
import type { ChipCall } from './callChipTypes';
import { chipTimeOf } from './chipTimeOf';

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 10, 10, 0);

const callOf = (over: Partial<ChipCall> = {}): ChipCall => ({
  id: 'sync',
  title: 'Harborline sync',
  start: START,
  end: START + 30 * MINUTE,
  key: { sourceId: null, eventUid: 'sync', occurrenceDate: 0 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
  ...over,
});

describe('calendarNoticeOf', () => {
  it('keeps one key for the five minute and the one minute moment', () => {
    const call = callOf();
    const soon = calendarNoticeOf({ notice: { call, phase: 'soon' }, now: START - 4 * MINUTE });
    const counting = calendarNoticeOf({
      notice: { call, phase: 'countdown' },
      now: START - 30_000,
    });

    expect(soon.key).toBe(counting.key);
    expect(soon.at).toBe(START);
    expect(soon.title).toBe('Harborline sync');
    expect(soon.message).toBe('in 4 min');
    expect(counting.message).toBe('in 30s');
  });

  it('says the same words as the call chip for the same moment', () => {
    const call = callOf();
    const now = START + 2 * MINUTE;

    expect(calendarNoticeOf({ notice: { call, phase: 'countdown' }, now }).message).toBe(
      chipTimeOf({ time: { kind: 'start', start: START }, now }),
    );
  });

  it('can join only when the meeting has a link', () => {
    const withLink = calendarNoticeOf({ notice: { call: callOf(), phase: 'soon' }, now: START });
    const without = calendarNoticeOf({
      notice: { call: callOf({ link: null }), phase: 'soon' },
      now: START - 2 * MINUTE,
    });

    expect(withLink.canJoin).toBe(true);
    expect(without.canJoin).toBe(false);
    expect(without.message).toBe('in 2 min');
  });

  it('shows the host of a link it does not know before opening it', () => {
    const checking = calendarNoticeOf({
      notice: { call: callOf({ isLinkTrusted: false }), phase: 'check-link' },
      now: START,
    });

    expect(checking.isLinkCheck).toBe(true);
    expect(checking.title).toBe('Harborline sync');
    expect(checking.message).toBe('meet.google.com');
  });
});
