import { describe, expect, it } from 'vitest';
import { calendarNoticeOf } from './calendarNoticeOf';
import type { ChipCall } from './callChipTypes';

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
    expect(soon.message).toContain('in 4m');
    expect(soon.message).not.toContain('meet.google.com');
    const unchecked = calendarNoticeOf({
      notice: { call: callOf({ isLinkTrusted: false }), phase: 'soon' },
      now: START - 4 * MINUTE,
    });
    expect(unchecked.message).toContain('meet.google.com');
    expect(counting.message).toBe('in 30s');
  });

  it('can join only when the meeting has a link', () => {
    const withLink = calendarNoticeOf({ notice: { call: callOf(), phase: 'soon' }, now: START });
    const without = calendarNoticeOf({
      notice: { call: callOf({ link: null }), phase: 'soon' },
      now: START - 2 * MINUTE,
    });

    expect(withLink.canJoin).toBe(true);
    expect(without.canJoin).toBe(false);
    expect(without.message).toContain('in 2m');
  });

  it('asks before opening a link it does not know', () => {
    const checking = calendarNoticeOf({
      notice: { call: callOf({ isLinkTrusted: false }), phase: 'check-link' },
      now: START,
    });

    expect(checking.isLinkCheck).toBe(true);
    expect(checking.title).toContain('Open');
  });
});
