// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { DEMO_CHAPTERS } from '../demoChapters';

const MAX_PRESS_WORDS = 16;
const MAX_WORKING_WORDS = 8;

const hints = DEMO_CHAPTERS.flatMap((chapter) => chapter.hints);

type WordsParams = {
  readonly text: string;
};

const wordsOf = ({ text }: WordsParams): number => text.split('**').join('').split(/\s+/).length;

describe('the words of the guide', () => {
  it.each(hints.map((hint) => [hint.id, hint] as const))('keeps %s short', (_, hint) => {
    expect(wordsOf({ text: hint.instruction })).toBeLessThanOrEqual(MAX_PRESS_WORDS);
    for (const line of hint.working ?? []) {
      expect(wordsOf({ text: line.text }), line.text).toBeLessThanOrEqual(MAX_WORKING_WORDS);
    }
  });

  it('gives every step a limit', () => {
    expect(hints.filter((hint) => hint.limitMs <= 0)).toEqual([]);
  });
});
