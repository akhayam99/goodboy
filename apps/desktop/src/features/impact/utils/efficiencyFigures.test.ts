// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cacheReuseOf, modelTipsOf } from './efficiencyFigures';

describe('cacheReuseOf', () => {
  it('divides cached input by input across providers', () => {
    expect(
      cacheReuseOf({
        entries: [
          {
            provider: 'anthropic',
            inputTokens: 100,
            cachedInputTokens: 60,
            cacheCreationInputTokens: 0,
            hitRatio: 0.6,
          },
          {
            provider: 'codex',
            inputTokens: 100,
            cachedInputTokens: 20,
            cacheCreationInputTokens: 0,
            hitRatio: 0.2,
          },
        ],
      }),
    ).toBe('40%');
  });

  it('has no figure when nothing was read, never 0%', () => {
    expect(cacheReuseOf({ entries: [] })).toBeNull();
  });
});

describe('modelTipsOf', () => {
  it('counts the accepted share of all tips with the right plural', () => {
    expect(
      modelTipsOf({
        outcomes: [
          { outcome: 'accepted', count: 1 },
          { outcome: 'dismissed', count: 3 },
        ],
      }),
    ).toEqual({ total: 4, taken: '25%', hint: '4 tips' });
    expect(modelTipsOf({ outcomes: [{ outcome: 'accepted', count: 1 }] }).hint).toBe('1 tip');
  });

  it('has no share when there were no tips', () => {
    expect(modelTipsOf({ outcomes: [] })).toEqual({ total: 0, taken: '', hint: '0 tips' });
  });
});
