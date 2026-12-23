import { describe, expect, it, vi } from 'vitest';
import { TAP_MAX_MS, tapOrHoldOf } from './tapOrHoldOf';

const rigOf = () => {
  const clock = { at: 1000 };
  const onPress = vi.fn();
  const onHoldRelease = vi.fn();
  const onTap = vi.fn();
  const gesture = tapOrHoldOf({ now: () => clock.at, onPress, onHoldRelease, onTap });
  return { clock, onPress, onHoldRelease, onTap, gesture };
};

describe('tap or hold', () => {
  it('a release one millisecond under the limit is a tap', () => {
    const { clock, onPress, onHoldRelease, onTap, gesture } = rigOf();

    gesture.press();
    clock.at += TAP_MAX_MS - 1;
    gesture.release({ isKeyUp: true });

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onHoldRelease).not.toHaveBeenCalled();
  });

  it('a release at the limit is a hold', () => {
    const { clock, onHoldRelease, onTap, gesture } = rigOf();

    gesture.press();
    clock.at += TAP_MAX_MS;
    gesture.release({ isKeyUp: true });

    expect(onHoldRelease).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('a second press before the release starts nothing new', () => {
    const { clock, onPress, onTap, gesture } = rigOf();

    gesture.press();
    clock.at += 50;
    gesture.press();
    clock.at += 50;
    gesture.release({ isKeyUp: true });

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('a short release that is not the key going up, like a window blur, is never a tap', () => {
    const { clock, onHoldRelease, onTap, gesture } = rigOf();

    gesture.press();
    clock.at += 20;
    gesture.release({ isKeyUp: false });

    expect(onTap).not.toHaveBeenCalled();
    expect(onHoldRelease).toHaveBeenCalledTimes(1);
  });

  it('a release with no press does nothing', () => {
    const { onHoldRelease, onTap, gesture } = rigOf();

    gesture.release({ isKeyUp: true });

    expect(onTap).not.toHaveBeenCalled();
    expect(onHoldRelease).not.toHaveBeenCalled();
  });

  it('a reset forgets the press, so the release after it is neither a tap nor a hold', () => {
    const { clock, onPress, onHoldRelease, onTap, gesture } = rigOf();

    gesture.press();
    clock.at += 50;
    gesture.reset();
    clock.at += 50;
    gesture.release({ isKeyUp: true });

    expect(onTap).not.toHaveBeenCalled();
    expect(onHoldRelease).not.toHaveBeenCalled();

    gesture.press();
    expect(onPress).toHaveBeenCalledTimes(2);
  });
});
