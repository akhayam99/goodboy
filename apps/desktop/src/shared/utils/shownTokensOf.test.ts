// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { shownTokensOf } from './shownTokensOf';

describe('shownTokensOf', () => {
  it('counts nothing for no text', () => {
    expect(shownTokensOf({ text: '' })).toBe(0);
  });

  it('counts a token for about every two letters', () => {
    expect(shownTokensOf({ text: 'x'.repeat(4_400) })).toBe(2_000);
  });
});
