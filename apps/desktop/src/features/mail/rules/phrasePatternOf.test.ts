import { describe, expect, it } from 'vitest';
import { phrasePatternOf } from './phrasePatternOf';

describe('phrasePatternOf', () => {
  it('finds a word that starts or ends with an accent', () => {
    const pattern = phrasePatternOf({ phrases: ['avverrà', 'è pregato'] });
    expect(pattern.test("L'addebito avverrà domani")).toBe(true);
    expect(pattern.test('Chi manca è pregato di scrivere')).toBe(true);
  });

  it('leaves a word inside a longer one', () => {
    const pattern = phrasePatternOf({ phrases: ['rata', 'fix'] });
    expect(pattern.test('gratata, prefixes, ratatà')).toBe(false);
  });
});
