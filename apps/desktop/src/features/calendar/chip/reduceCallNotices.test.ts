import { describe, expect, it } from 'vitest';
import type { ChipCall } from './callChipTypes';
import { reduceCallNotices } from './reduceCallNotices';

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 10, 10, 0);

const callOf = (id: string, over: Partial<ChipCall> = {}): ChipCall => ({
  id,
  title: `Harborline ${id}`,
  start: START,
  end: START + 30 * MINUTE,
  key: { sourceId: null, eventUid: id, occurrenceDate: 0 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
  ...over,
});

describe('reduceCallNotices', () => {
  it('opens one notice at five minutes and turns the same one into a countdown', () => {
    const call = callOf('sync');
    const soon = reduceCallNotices({
      notices: [],
      input: { kind: 'alert', moment: 'five-minutes', call },
    });
    const counting = reduceCallNotices({
      notices: soon,
      input: { kind: 'alert', moment: 'one-minute', call },
    });

    expect(soon).toEqual([{ call, phase: 'soon' }]);
    expect(counting).toEqual([{ call, phase: 'countdown' }]);
  });

  it('brings a snoozed notice back as a countdown', () => {
    const call = callOf('sync');
    const next = reduceCallNotices({
      notices: [],
      input: { kind: 'alert', moment: 'snoozed', call },
    });

    expect(next[0]?.phase).toBe('countdown');
  });

  it('drops a notice when its call ends or is dropped', () => {
    const call = callOf('sync');
    const held = [{ call, phase: 'soon' as const }];

    expect(
      reduceCallNotices({ notices: held, input: { kind: 'alert', moment: 'ended', call } }),
    ).toEqual([]);
    expect(reduceCallNotices({ notices: held, input: { kind: 'drop', callId: 'sync' } })).toEqual(
      [],
    );
  });

  it('moves a notice to the link check without a second notice', () => {
    const call = callOf('sync');
    const next = reduceCallNotices({
      notices: [{ call, phase: 'soon' }],
      input: { kind: 'check', callId: 'sync' },
    });

    expect(next).toEqual([{ call, phase: 'check-link' }]);
  });

  it('lets a countdown go ten minutes after the start and a reminder at the end', () => {
    const counting = { call: callOf('a'), phase: 'countdown' as const };
    const soon = { call: callOf('b'), phase: 'soon' as const };
    const at = (offset: number) =>
      reduceCallNotices({
        notices: [counting, soon],
        input: { kind: 'expire', now: START + offset },
      }).map((notice) => notice.call.id);

    expect(at(9 * MINUTE)).toEqual(['a', 'b']);
    expect(at(10 * MINUTE)).toEqual(['b']);
    expect(at(30 * MINUTE)).toEqual([]);
  });

  it('drops a notice for a meeting that was cancelled or moved', () => {
    const kept = callOf('kept');
    const moved = callOf('moved');
    const next = reduceCallNotices({
      notices: [
        { call: kept, phase: 'soon' },
        { call: moved, phase: 'soon' },
        { call: callOf('gone'), phase: 'soon' },
      ],
      input: { kind: 'keep', calls: [kept, { ...moved, start: START + 60 * MINUTE }] },
    });

    expect(next.map((notice) => notice.call.id)).toEqual(['kept']);
  });
});
