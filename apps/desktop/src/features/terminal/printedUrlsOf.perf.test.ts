import { describe, expect, it } from 'vitest';
import { printedUrlsOf } from './printedUrlsOf';

const BUDGET_MS = 1000;

describe('the printed urls of terminal output', () => {
  it('reads output full of unterminated escapes in linear time', () => {
    const text = `${'\u001b]'.repeat(200_000)}http://localhost:3000/`;
    const startedAt = performance.now();

    expect(printedUrlsOf({ text })).toEqual(['http://localhost:3000/']);
    expect(performance.now() - startedAt).toBeLessThan(BUDGET_MS);
  });
});
