import { describe, expect, it } from 'vitest';
import { untilVoiceIdle } from './untilVoiceIdle';

describe('untilVoiceIdle', () => {
  it('returns at once when no voice round is running', async () => {
    expect(await untilVoiceIdle({ isBusy: () => false, isCurrent: () => true })).toBe(true);
  });

  it('waits while a voice round is in flight, then goes ahead', async () => {
    const started = Date.now();

    const isIdle = await untilVoiceIdle({
      isBusy: () => Date.now() - started < 300,
      isCurrent: () => true,
    });

    expect(isIdle).toBe(true);
    expect(Date.now() - started).toBeGreaterThanOrEqual(250);
  });

  it('gives up when a newer fold replaced this one', async () => {
    expect(await untilVoiceIdle({ isBusy: () => true, isCurrent: () => false })).toBe(false);
  });
});
