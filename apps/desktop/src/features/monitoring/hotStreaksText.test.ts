import { describe, expect, it } from 'vitest';
import { hotStreaksOfText, hotStreaksTextOf } from './hotStreaksText';

describe('hotStreaksText', () => {
  it('keeps only the streaks long enough to alert, in a stable order', () => {
    const text = hotStreaksTextOf({ streaks: { '9:b': 40, '7:a': 36, '8:c': 35 } });

    expect(text).toBe('7:a|36;9:b|40');
    expect(hotStreaksTextOf({ streaks: { '9:b': 40, '7:a': 36 } })).toBe(text);
  });

  it('reads back what it wrote, birth ids included', () => {
    const streaks = { '7:1700000000.000100': 36, '9:': 41 };

    expect(hotStreaksOfText({ text: hotStreaksTextOf({ streaks }) })).toEqual(streaks);
  });

  it('reads nothing from an empty text', () => {
    expect(hotStreaksOfText({ text: '' })).toEqual({});
  });
});
