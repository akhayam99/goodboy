import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChipCall } from './callChipTypes';
import { applyCallNotice } from './applyCallNotice';
import { joinNotice } from './joinNotice';
import { useCallNoticeStore } from './callNoticeStore';
import { useCallChipStore } from './callChipStore';
import { openEventNotice } from './openEventNotice';

const call = (over: Partial<ChipCall> = {}): ChipCall => ({
  id: 'sync',
  title: 'Harborline sync',
  start: Date.now() + 4 * 60_000,
  end: Date.now() + 34 * 60_000,
  key: { sourceId: null, eventUid: 'sync', occurrenceDate: 0 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
  ...over,
});

const hold = (held: ChipCall) =>
  applyCallNotice({ input: { kind: 'alert', moment: 'five-minutes', call: held } });

beforeEach(() => {
  useCallNoticeStore.setState({ notices: [] });
  useCallChipStore.setState({ state: { kind: 'hidden' } });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('joinNotice', () => {
  it('keeps the notice when the join fails and drops it when a retry works', async () => {
    const held = call();
    hold(held);
    const join = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    await joinNotice({ notice: { call: held, phase: 'soon' }, join });
    expect(useCallNoticeStore.getState().notices).toHaveLength(1);

    await joinNotice({ notice: { call: held, phase: 'soon' }, join });
    expect(useCallNoticeStore.getState().notices).toHaveLength(0);
    expect(useCallChipStore.getState().state.kind).toBe('in-call');
    expect(join).toHaveBeenCalledTimes(2);
  });

  it('asks about an unknown link in the same notice before it opens', async () => {
    const held = call({ isLinkTrusted: false });
    hold(held);
    const join = vi.fn().mockResolvedValue(true);

    await joinNotice({ notice: { call: held, phase: 'soon' }, join });

    expect(join).not.toHaveBeenCalled();
    expect(useCallNoticeStore.getState().notices[0]?.phase).toBe('check-link');
  });
});

describe('openEventNotice', () => {
  it('keeps the notice when the event does not open and drops it on the retry', async () => {
    const held = call({ link: null });
    hold(held);
    const open = vi
      .fn()
      .mockRejectedValueOnce(new Error('no window'))
      .mockResolvedValueOnce(undefined);

    await expect(openEventNotice({ call: held, open })).rejects.toThrow('no window');
    expect(useCallNoticeStore.getState().notices).toHaveLength(1);

    await openEventNotice({ call: held, open });
    expect(useCallNoticeStore.getState().notices).toHaveLength(0);
  });
});
