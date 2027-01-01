// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { memoryFillOf } from './memoryFillOf';

describe('memoryFillOf', () => {
  it('speaks only when the chat is near its limit', () => {
    const fill = { tokens: 276_000, window: 400_000, percent: 69 };
    expect(memoryFillOf({ fill: null })).toBeNull();
    expect(memoryFillOf({ fill })).toBeNull();
    expect(memoryFillOf({ fill: { ...fill, percent: 70 } })).toMatchObject({ percent: 70 });
  });
});
