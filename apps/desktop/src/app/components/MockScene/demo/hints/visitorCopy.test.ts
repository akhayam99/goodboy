// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { DEMO_CHAPTERS } from '../demoChapters';

const MAX_WORDS = 16;

const SPEC_PHRASES = [
  'setup advances',
  'the chat records',
  'marked ready',
  'remains open',
  'prepared text',
  'is selected',
] as const;

const WAITS_ON_A_SCRIPT = [
  'setup-linear',
  'story-answer',
  'plan-send',
  'plan-approve',
  'fix-start',
  'fix-push',
] as const;

const hints = DEMO_CHAPTERS.flatMap((chapter) => chapter.hints);

type WordsParams = {
  readonly text: string;
};

const wordsOf = ({ text }: WordsParams): number => text.split('**').join('').split(/\s+/).length;

describe('the step copy', () => {
  it('has a result for every step that reads as visitor copy', () => {
    expect(hints.length).toBeGreaterThan(0);
    for (const hint of hints) {
      expect(wordsOf({ text: hint.result }), hint.id).toBeLessThanOrEqual(MAX_WORDS);
      for (const phrase of SPEC_PHRASES) {
        expect(hint.result.toLowerCase(), hint.id).not.toContain(phrase);
      }
    }
  });

  it.each(WAITS_ON_A_SCRIPT)('names the work while %s runs', (id) => {
    const hint = hints.find((entry) => entry.id === id);
    expect(hint?.progressCopy ?? '').not.toBe('');
    expect(hint?.progress ?? '').not.toBe('');
  });

  it('keeps every instruction short', () => {
    for (const hint of hints) {
      expect(wordsOf({ text: hint.instruction }), hint.id).toBeLessThanOrEqual(MAX_WORDS);
    }
  });

  it('holds eleven presses, spread over the five ticks', () => {
    expect(hints.map((hint) => hint.id)).toEqual([
      'setup-agents',
      'setup-create',
      'setup-linear',
      'bring-start',
      'story-answer',
      'plan-open',
      'plan-send',
      'plan-approve',
      'fix-start',
      'fix-apply',
      'fix-push',
    ]);
    expect(DEMO_CHAPTERS.map((chapter) => [chapter.tick, chapter.hints.length])).toEqual([
      ['Set up', 3],
      ['Hand off', 1],
      ['Decide', 1],
      ['Steer', 3],
      ['Ship', 3],
    ]);
  });
});
