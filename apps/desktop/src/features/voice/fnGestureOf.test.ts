// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fnGestureOf } from './fnGestureOf';
import { TAP_MAX_MS } from './tapOrHoldOf';

const setup = () => {
  const calls: string[] = [];
  const gesture = fnGestureOf({
    now: () => performance.now(),
    onArm: () => calls.push('arm'),
    onPress: () => calls.push('press'),
    onNearEnd: () => calls.push('near'),
    onHoldRelease: () => calls.push('release'),
    onDrop: () => calls.push('drop'),
    onCancel: () => calls.push('cancel'),
  });
  return { calls, gesture };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('fnGestureOf', () => {
  it('arms at once, presses when the hold lasts the tap limit and releases when fn comes up', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    expect(calls).toEqual(['arm']);
    vi.advanceTimersByTime(TAP_MAX_MS);
    expect(calls).toEqual(['arm', 'press']);
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['arm', 'press', 'release']);
  });

  it.each(['up', 'broken'] as const)('drops the sound when %s comes before the limit', (phase) => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    gesture.phase({ phase });
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['arm', 'drop']);
  });

  it('a broken hold cancels and the release after it says nothing', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(2_000);
    gesture.phase({ phase: 'broken' });
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['arm', 'press', 'cancel']);
  });

  it('presses once however many downs arrive', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.phase({ phase: 'down' });
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['arm', 'press']);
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

    expect(calls).toEqual(['arm', 'press', 'cancel']);
  });

  it('drops the sound on a blur that came before the limit', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    gesture.cancel();
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['arm', 'drop']);
  });
});
