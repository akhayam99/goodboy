// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { shortPathsOf } from './shortPathsOf';

describe('shortPathsOf', () => {
  it('cuts a file path to its file name and keeps the words around it', () => {
    expect(
      shortPathsOf({ text: 'Fixed rounding in packages/ledger-core/src/round.ts today' }),
    ).toBe('Fixed rounding in round.ts today');
  });

  it('keeps the punctuation next to a path', () => {
    expect(shortPathsOf({ text: 'Changed (src/payments-api/charge.ts), then ran tests.' })).toBe(
      'Changed (charge.ts), then ran tests.',
    );
  });

  it('leaves links, plain words with a slash and text with no path alone', () => {
    const text = 'See https://example.com/docs/page.html and read/write notes, 1/2 done';
    expect(shortPathsOf({ text })).toBe(text);
  });
});
