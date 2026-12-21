// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AUTO_INFRASTRUCTURE_REASONS } from '@goodboy/core/auto/infrastructure-reason';
import { withoutReasonCodesOf } from './withoutReasonCodesOf';

describe('withoutReasonCodesOf', () => {
  it('drops a bracketed code with the space before it', () => {
    expect(withoutReasonCodesOf({ text: 'It stopped (model_not_available).' })).toBe('It stopped.');
  });

  it('turns every bare underscore code into a readable phrase, never into nothing', () => {
    const codes = AUTO_INFRASTRUCTURE_REASONS.filter((code) => code.includes('_'));
    expect(codes).toEqual(expect.arrayContaining(['kickoff_failed', 'usage_limit', 'rate_limit']));
    for (const code of codes) {
      const shown = withoutReasonCodesOf({ text: `It failed: ${code}.` });
      expect(shown).not.toContain(code);
      expect(shown).not.toBe('It failed: .');
      expect(shown.length).toBeGreaterThan('It failed: .'.length);
    }
  });

  it('answers a long run of blanks without backtracking', () => {
    const text = `${' '.repeat(50_000)}x`;
    expect(withoutReasonCodesOf({ text })).toBe(text);
  });
});
