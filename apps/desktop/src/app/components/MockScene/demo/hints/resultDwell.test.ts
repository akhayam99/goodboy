// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DEMO_CHAPTERS } from '../demoChapters';
import { dwellOf } from './dwellOf';

const hints = DEMO_CHAPTERS.flatMap((chapter) => chapter.hints);

describe('the time a finished step stays', () => {
  it('is nothing between two steps, and long enough to read after the last', () => {
    expect(hints.slice(0, -1).map((hint) => dwellOf({ hint }))).toEqual(
      hints.slice(0, -1).map(() => 0),
    );
    expect(hints.slice(-1).map((hint) => dwellOf({ hint }))).toEqual([2400]);
  });
});
