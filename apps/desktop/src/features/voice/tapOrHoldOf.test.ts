// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_MAX_MS, HOLD_WARN_MS, TAP_MAX_MS, tapOrHoldOf } from './tapOrHoldOf';

const LAST_WORDS_MS = 260;
const KEPT_SOUND_MS = 30_000;

const setup = () => {
  const calls: string[] = [];
  const gesture = tapOrHoldOf({
    now: () => performance.now(),
    onArm: () => calls.push('arm'),
    onPress: () => calls.push('press'),
    onNearEnd: () => calls.push('near'),
    onHoldRelease: () => calls.push('release'),
    onTap: () => calls.push('tap'),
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

describe('tap or hold', () => {
  it('arms at once and presses only when the key stayed down for the limit', () => {
    const { calls, gesture } = setup();

    gesture.press();
    expect(calls).toEqual(['arm']);
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    expect(calls).toEqual(['arm']);
    vi.advanceTimersByTime(1);
    expect(calls).toEqual(['arm', 'press']);
    gesture.release({ isKeyUp: true });

    expect(calls).toEqual(['arm', 'press', 'release']);
  });

  it('a release one millisecond under the limit is a tap', () => {
    const { calls, gesture } = setup();

    gesture.press();
    vi.advanceTimersByTime(TAP_MAX_MS - 1);
    gesture.release({ isKeyUp: true });
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['arm', 'tap']);
  });

  it('a long hold is a hold even when its timer comes late', () => {
    const clock = { at: 1000 };
    const calls: string[] = [];
    const gesture = tapOrHoldOf({
      now: () => clock.at,
      onArm: () => calls.push('arm'),
      onPress: () => calls.push('press'),
      onNearEnd: () => calls.push('near'),
      onHoldRelease: () => calls.push('release'),
      onTap: () => calls.push('tap'),
      onDrop: () => calls.push('drop'),
      onCancel: () => calls.push('cancel'),
    });

    gesture.press();
    clock.at += TAP_MAX_MS;
    gesture.release({ isKeyUp: true });
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['arm', 'press', 'release']);
  });

  it('a second press before the release starts nothing new', () => {
    const { calls, gesture } = setup();

    gesture.press();
    gesture.press();
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.press();
    vi.advanceTimersByTime(TAP_MAX_MS);

    expect(calls).toEqual(['arm', 'press']);
  });

  it('a short release that is not the key going up, like a window blur, drops the sound', () => {
    const { calls, gesture } = setup();

    gesture.press();
    vi.advanceTimersByTime(20);
    gesture.release({ isKeyUp: false });

    expect(calls).toEqual(['arm', 'drop']);
  });

  it('a release or a cancel with no press does nothing', () => {
    const { calls, gesture } = setup();

    gesture.release({ isKeyUp: true });
    gesture.cancel();

    expect(calls).toEqual([]);
  });

  it('a cancel before the limit drops, and the release after it is neither a tap nor a hold', () => {
    const { calls, gesture } = setup();

    gesture.press();
    vi.advanceTimersByTime(50);
    gesture.cancel();
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.release({ isKeyUp: true });

    expect(calls).toEqual(['arm', 'drop']);
    gesture.press();
    expect(calls).toEqual(['arm', 'drop', 'arm']);
  });

  it('a reset forgets the press and says nothing, before the limit and after it', () => {
    const { calls, gesture } = setup();

    gesture.press();
    gesture.reset();
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.release({ isKeyUp: true });
    expect(calls).toEqual(['arm']);

    gesture.press();
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.reset();
    gesture.release({ isKeyUp: true });
    expect(calls).toEqual(['arm', 'arm', 'press']);
  });

  it('a cancel of a live hold cancels it once', () => {
    const { calls, gesture } = setup();

    gesture.press();
    vi.advanceTimersByTime(TAP_MAX_MS);
    gesture.cancel();
    gesture.cancel();
    gesture.release({ isKeyUp: true });

    expect(calls).toEqual(['arm', 'press', 'cancel']);
  });

  it('warns five seconds before it sends by itself, and the key going up after says nothing', () => {
    const { calls, gesture } = setup();

    gesture.press();
    vi.advanceTimersByTime(HOLD_WARN_MS - 1);
    expect(calls).toEqual(['arm', 'press']);
    vi.advanceTimersByTime(1);
    expect(calls).toEqual(['arm', 'press', 'near']);
    vi.advanceTimersByTime(HOLD_MAX_MS - HOLD_WARN_MS);
    gesture.release({ isKeyUp: true });

    expect(HOLD_MAX_MS - HOLD_WARN_MS).toBe(5_000);
    expect(HOLD_MAX_MS + LAST_WORDS_MS).toBeLessThanOrEqual(KEPT_SOUND_MS);
    expect(calls).toEqual(['arm', 'press', 'near', 'release']);
  });

  it('says nothing about the end of a hold that was released before it', () => {
    const { calls, gesture } = setup();

    gesture.press();
    vi.advanceTimersByTime(10_000);
    gesture.release({ isKeyUp: true });
    vi.advanceTimersByTime(HOLD_MAX_MS);

    expect(calls).toEqual(['arm', 'press', 'release']);
  });
});
