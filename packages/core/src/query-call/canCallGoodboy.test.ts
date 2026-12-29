import { describe, expect, it } from 'vitest';
import { canCallGoodboy } from './canCallGoodboy';

describe('canCallGoodboy', () => {
  it.each([
    ['codex', true, false],
    ['codex', false, true],
    ['anthropic', true, true],
    ['cursor', true, true],
    ['copilot', true, true],
  ] as const)('answers for %s, Windows %s: %s', (provider, isWindows, canCall) => {
    expect(canCallGoodboy({ provider, isWindows })).toBe(canCall);
  });
});
