// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fnGestureOf } from './fnGestureOf';
import { TAP_MAX_MS } from './tapOrHoldOf';

const setup = () => {
  const clock = { at: 0 };
  const calls: string[] = [];
  const gesture = fnGestureOf({
    now: () => clock.at,
    onPress: () => calls.push('press'),
    onHoldRelease: () => calls.push('release'),
    onCancel: () => calls.push('cancel'),
  });
  return { clock, calls, gesture };
};

describe('fnGestureOf', () => {
  it('presses on down and releases a hold that lasted the tap limit', () => {
    const { clock, calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    clock.at = TAP_MAX_MS;
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['press', 'release']);
  });

  it('a tap of fn cancels and never releases', () => {
    const { clock, calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    clock.at = TAP_MAX_MS - 1;
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['press', 'cancel']);
  });

  it('a broken hold cancels and the release after it says nothing', () => {
    const { clock, calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    clock.at = 2000;
    gesture.phase({ phase: 'broken' });
    gesture.phase({ phase: 'up' });

    expect(calls).toEqual(['press', 'cancel']);
  });

  it('presses once however many downs arrive', () => {
    const { calls, gesture } = setup();
    gesture.phase({ phase: 'down' });
    gesture.phase({ phase: 'down' });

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
    gesture.cancel();
    gesture.cancel();

    expect(calls).toEqual(['press', 'cancel']);
  });
});
