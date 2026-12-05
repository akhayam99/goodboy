// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ value: 'darwin' }));

vi.mock('../../platform', () => ({ currentPlatform: () => platform.value }));

import { macEditSequenceOf } from './macEditSequenceOf';

type KeyParams = {
  readonly key: string;
  readonly init?: KeyboardEventInit;
  readonly type?: string;
};

const press = ({ key, init = {}, type = 'keydown' }: KeyParams): string | null =>
  macEditSequenceOf({ event: new KeyboardEvent(type, { key, ...init }) });

beforeEach(() => {
  platform.value = 'darwin';
});

describe('mac editing keys in the terminal', () => {
  it('maps Cmd and Option arrows and Backspace to the line and word sequences', () => {
    expect(press({ key: 'ArrowLeft', init: { metaKey: true } })).toBe('\x01');
    expect(press({ key: 'ArrowRight', init: { metaKey: true } })).toBe('\x05');
    expect(press({ key: 'Backspace', init: { metaKey: true } })).toBe('\x15');
    expect(press({ key: 'ArrowLeft', init: { altKey: true } })).toBe('\x1bb');
    expect(press({ key: 'ArrowRight', init: { altKey: true } })).toBe('\x1bf');
    expect(press({ key: 'Backspace', init: { altKey: true } })).toBe('\x1b\x7f');
  });

  it('maps nothing with another modifier, another key, a keyup or another platform', () => {
    expect(press({ key: 'ArrowLeft', init: { metaKey: true, shiftKey: true } })).toBeNull();
    expect(press({ key: 'ArrowLeft', init: { altKey: true, ctrlKey: true } })).toBeNull();
    expect(press({ key: 'ArrowLeft', init: { metaKey: true, altKey: true } })).toBeNull();
    expect(press({ key: 'ArrowLeft' })).toBeNull();
    expect(press({ key: 'e', init: { altKey: true } })).toBeNull();
    expect(press({ key: 'ArrowLeft', init: { altKey: true }, type: 'keyup' })).toBeNull();
    platform.value = 'linux';
    expect(press({ key: 'ArrowLeft', init: { altKey: true } })).toBeNull();
  });
});
