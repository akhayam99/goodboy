// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fnGestureOf } from './fnGestureOf';
import { TAP_MAX_MS } from './tapOrHoldOf';

const setup = () => {
  const calls: string[] = [];
  const gesture = fnGestureOf({
    onPress: () => calls.push('press'),
    onHoldRelease: () => calls.push('release'),
    onCancel: () => calls.push('cancel'),
  });
  return { calls, gesture };
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('fnGestureOf', () => {
  it('presses when the hold lasts the tap limit and releases when fn comes up', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS);
    expect(calls).toEqual(['press']);
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['press', 'release']);
  });

  it.each(['up', 'broken'] as const)('says nothing when %s comes before the limit', (phase) => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    gesture.phase({ phase });
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual([]);
  });

  it('a broken hold cancels and the release after it says nothing', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(2_000);
    gesture.phase({ phase: 'broken' });
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['press', 'cancel']);
  });

  it('presses once however many downs arrive', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['press']);
  });

  it('ignores an up or a broken with no hold', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'up' });
    gesture.phase({ phase: 'broken' });

    expect(calls).toEqual([]);
  });

  it('cancels a live hold when the window blurs, and only a live one', () => {
    const { calls, gesture } = setup();
    gesture.cancel();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.cancel();
    gesture.cancel();

    expect(calls).toEqual(['press', 'cancel']);
  });

  it('starts nothing after a blur that came before the limit', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    gesture.cancel();
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual([]);
  });
});
