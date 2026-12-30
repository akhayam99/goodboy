import { describe, expect, it } from 'vitest';
import { ownWordsOf } from './ownWordsOf';

describe('a false start in a very long phrase', () => {
  it('is looked for in no time', () => {
    const said = `${'the ... '.repeat(4000)}${' , '.repeat(4000)}ask the Lead to run the tests`;
    const startedAt = performance.now();

    ownWordsOf({
      text: 'Run the tests',
      said,
      ordinal: 0,
      count: 1,
      isLast: true,
      isSpoken: true,
    });

    expect(performance.now() - startedAt).toBeLessThan(2000);
  });
});
