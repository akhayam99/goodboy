// @vitest-environment node
import { expect, it } from 'vitest';
import { isSentenceStart } from './isSentenceStart';

it('reads a long run of spaces in the middle of a text in bounded time', () => {
  const before = `Ask${' '.repeat(200_000)}Nora`;
  const started = performance.now();
  expect(isSentenceStart({ before })).toBe(false);
  expect(performance.now() - started).toBeLessThan(1_000);
});
