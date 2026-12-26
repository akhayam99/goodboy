// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { DEMO_CHAPTERS } from '../demoChapters';
import { stepNumberOf } from './stepNumberOf';

describe('the number of a step', () => {
  it('runs from one to the last over all the parts', () => {
    const hints = DEMO_CHAPTERS.flatMap((chapter) => chapter.hints);
    const steps = hints.map((hint) => stepNumberOf({ chapters: DEMO_CHAPTERS, hintId: hint.id }));

    expect(steps.map(({ number }) => number)).toEqual(hints.map((_, index) => index + 1));
    expect(new Set(steps.map(({ total }) => total))).toEqual(new Set([hints.length]));
  });
});
