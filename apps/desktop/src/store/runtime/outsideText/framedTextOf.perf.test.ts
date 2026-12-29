import { describe, expect, it } from 'vitest';
import { framedTextOf } from './framedTextOf';

describe('framedTextOf', () => {
  it('reads a long text in little time', () => {
    const long = Array.from({ length: 400 }, (_, index) => `line ${index} ${'a '.repeat(20)}`).join(
      '\n',
    );
    const started = performance.now();
    framedTextOf({ text: `${long}\nmine`, texts: [{ source: 'a comment', text: long }] });

    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
