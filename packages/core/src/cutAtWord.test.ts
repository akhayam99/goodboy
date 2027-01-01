import { describe, expect, it } from 'vitest';
import { cutAtWord } from './cutAtWord';

describe('cutAtWord', () => {
  it('never leaves half a word, so never half a key', () => {
    const key = ['ghp', 'abcdefghijklmnopqrstuvwxyz012345'].join('_');
    expect(cutAtWord({ text: `push with ${key} now`, max: 30 })).toBe('push with ');
    expect(cutAtWord({ text: `push with ${key} now`, max: 47 })).toBe(`push with ${key} `);
  });

  it('keeps a whole word that ends at the limit, and short text as it is', () => {
    expect(cutAtWord({ text: 'push the branch', max: 8 })).toBe('push the');
    expect(cutAtWord({ text: 'push', max: 8 })).toBe('push');
  });

  it('cuts text that has no words where it has to', () => {
    expect(cutAtWord({ text: 'x'.repeat(900), max: 500 })).toHaveLength(500);
  });
});
